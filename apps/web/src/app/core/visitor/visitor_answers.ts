import { DestroyRef, DOCUMENT, Injectable, inject } from '@angular/core'
import {
  readVisitorAnswer,
  type OwnVisitorRecord,
  type VisitorAnswer,
  type VisitorRecord,
} from '@monkiroots/shared'
import type { Refusal } from '../../domain/visitor/refusal'
import { TAB_TURNS } from './tab_turns'
import { TreeRequests } from './tree_requests'
import { waitingAnswerKey, WaitingAnswers } from './waiting_answers'

/**
 * What became of what a visitor said about themselves.
 *
 * - `sent`: the server has it, as `visitor`.
 * - `waiting`: it is kept on this device and goes by itself at the next start with a
 *   connection. `why` says what stopped it: `offline`, `tooMany`, `failed`, or `full`
 *   when the tree holds as many visitors as it may until its keeper erases some.
 * - `invalid`: the server cannot keep it, for instance about a person the tree no longer
 *   has. It is not kept: ask again.
 * - `locked`: the tree is not open here any more. It is not kept.
 * - `refused`: the server will never take it as it is, and `why` says which refusal it
 *   was (`keeperOnly`, `closedLink`, `gone`, `rejected`). It is not kept: sending it again
 *   at every start would change nothing, and a typed name would stay on the device for it.
 * - `nothing`: nothing was waiting, or another tab had sent it already.
 */
export type SaidResult =
  | { kind: 'sent'; visitor: VisitorRecord }
  | { kind: 'waiting'; why: Refusal }
  | { kind: 'invalid' }
  | { kind: 'locked' }
  | { kind: 'refused'; why: Refusal }
  | { kind: 'nothing' }

/** The refusals after which the same answer may still arrive: it waits for those only. */
const WAITS_FOR: readonly Refusal['kind'][] = ['offline', 'tooMany', 'full', 'failed']

/**
 * What this session said so far. `visitor` is what the server has, or `null`; `waiting`
 * is an answer of this device that the server does not have yet, which is the later one.
 */
export type OwnAnswer =
  { kind: 'own'; visitor: VisitorRecord | null; waiting: VisitorAnswer | null } | Refusal

/**
 * What a visitor said about themselves, on its way to whoever keeps the tree
 * (`PUT /visitor`). An answer is written to the device before it is sent and deleted
 * once the server has it, so none is lost without a connection or when the app is
 * closed. One request at a time for each tree, always with the last answer: an older
 * one never arrives after a newer one, and never twice from two tabs.
 */
@Injectable({ providedIn: 'root' })
export class VisitorAnswers {
  private readonly requests = inject(TreeRequests)
  private readonly kept = inject(WaitingAnswers)
  private readonly oneTabAtATime = inject(TAB_TURNS)
  /** By tree: the sending in course, which the next one waits for. */
  private readonly turns = new Map<string, Promise<unknown>>()
  /** By tree: how many answers were said in this visit. */
  private readonly said = new Map<string, number>()
  /** By tree: how the last try ended, and how many answers had been said when it began. */
  private readonly tried = new Map<string, { said: number; result: SaidResult }>()

  constructor() {
    const window = inject(DOCUMENT).defaultView
    if (!window) return
    // The connection is back: whatever waits for a tree of this visit goes now.
    const online = () => {
      for (const slug of this.turns.keys()) void this.sendWaiting(slug)
    }
    window.addEventListener('online', online)
    inject(DestroyRef).onDestroy(() => window.removeEventListener('online', online))
  }

  /** Keeps the answer on the device and sends it. Saying another replaces the one that waits. */
  say(slug: string, answer: VisitorAnswer): Promise<SaidResult> {
    const said = (this.said.get(slug) ?? 0) + 1
    this.said.set(slug, said)
    this.kept.write(slug, JSON.stringify(answer))
    return this.inTurn(slug, async () => {
      // A try that began after this answer was said carried it, or a later one: once is enough.
      const tried = this.tried.get(slug)
      return tried !== undefined && tried.said >= said ? tried.result : this.sendLast(slug)
    })
  }

  /**
   * Sends what waits for a tree, if anything does. `TreeGate` calls it whenever it finds
   * the tree open in this browser, which is the next start with a connection: nobody is
   * asked again.
   */
  sendWaiting(slug: string): Promise<SaidResult> {
    return this.inTurn(slug, () => this.sendLast(slug))
  }

  private inTurn(slug: string, send: () => Promise<SaidResult>): Promise<SaidResult> {
    const turn = (this.turns.get(slug) ?? Promise.resolve()).then(() =>
      this.oneTabAtATime(waitingAnswerKey(slug), send)
    )
    // Nothing here rejects; if a browser ever refused the turn, the next one must still run.
    const settled = turn.catch((): SaidResult => ({ kind: 'waiting', why: { kind: 'failed' } }))
    this.turns.set(slug, settled)
    return settled
  }

  /**
   * The tree is not open in this browser any more (`TreeGate`): what this visit said and
   * tried is over with it. What waited on the device is wiped with the tree (`TreeStore`).
   */
  forget(slug: string): void {
    this.said.delete(slug)
    this.tried.delete(slug)
  }

  /** The answer that waits on this device for a tree, or `null`. */
  waiting(slug: string): VisitorAnswer | null {
    return read(this.kept.read(slug))
  }

  /** `GET /visitor`, with what still waits here. */
  async own(slug: string): Promise<OwnAnswer> {
    const answered = await this.requests.read<OwnVisitorRecord>(slug, '/visitor')
    if (!answered.ok) return answered.refusal
    return { kind: 'own', visitor: answered.value.visitor, waiting: this.waiting(slug) }
  }

  private async sendLast(slug: string): Promise<SaidResult> {
    for (;;) {
      const said = this.said.get(slug) ?? 0
      const ended = (result: SaidResult) => {
        this.tried.set(slug, { said, result })
        return result
      }
      const text = this.kept.read(slug)
      const answer = read(text)
      if (answer === null) {
        // Something that is no answer can never be sent: it does not stay.
        if (text !== null) this.kept.delete(slug)
        return ended({ kind: 'nothing' })
      }
      const answered = await this.requests.write<VisitorRecord>('PUT', slug, '/visitor', answer)
      // Another answer may have been said while this one travelled: it goes next.
      const isLast = this.kept.read(slug) === text
      const result = resultOf(answered)
      if (result.kind === 'waiting') return ended(result)
      if (isLast) {
        this.kept.delete(slug)
        return ended(result)
      }
    }
  }
}

function read(text: string | null): VisitorAnswer | null {
  if (text === null) return null
  try {
    return readVisitorAnswer(JSON.parse(text))
  } catch {
    return null
  }
}

function resultOf(
  answered: { ok: true; value: VisitorRecord } | { ok: false; refusal: Refusal }
): SaidResult {
  if (answered.ok) return { kind: 'sent', visitor: answered.value }
  const { refusal } = answered
  if (refusal.kind === 'invalid' || refusal.kind === 'locked') return { kind: refusal.kind }
  return { kind: WAITS_FOR.includes(refusal.kind) ? 'waiting' : 'refused', why: refusal }
}
