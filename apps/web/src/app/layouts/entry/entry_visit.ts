import { Location } from '@angular/common'
import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core'
import { NavigationEnd, Router } from '@angular/router'
import type { VisitorSide } from '@monkiroots/shared'
import { WayBack } from '../../core/navigation/way_back'
import { TreeGate } from '../../core/tree/tree_gate'
import { TreeStore } from '../../core/tree/tree.store'
import { VisitorAnswers, type SaidResult } from '../../core/visitor/visitor_answers'
import { treePath, YOU_PATH } from '../../domain/address/tree_path'
import { entryStepPath, type EntryProgress, type EntryStep } from '../../domain/entry/entry_step'
import type { DescendantLine, DescendantSteps, LineStep } from '../../domain/tree/descendant_line'
import type { DescendantViewer } from '../../domain/tree/descendant_viewer'
import type { PersonRef } from '../../domain/tree/person_ref'
import { drawnFrom, type VisitorEnding } from '../../domain/visitor/visitor_ending'
import { visitorAnswer } from '../../domain/visitor/visitor_said'

/** Who was pressed among the suggestions, before "yes": one press never answers by itself. */
export type Pending =
  | { kind: 'person'; person: PersonRef; detail: string | null }
  | { kind: 'parents'; viewer: DescendantViewer; people: PersonRef[] }

/** Whose kinship is asked. */
export interface AskedAbout {
  personId: string
  /** The distances that may be answered. */
  steps: readonly DescendantSteps[]
  /** Whoever was pressed together with them, who is not asked about again. */
  partnerId: string | null
  /** Pressed among the suggestions, or chosen as somebody they know. */
  from: 'name' | 'people'
}

/** What became of the last answer: on its way, or how that ended. */
export type Outcome = 'sending' | Exclude<SaidResult, { kind: 'nothing' }>['kind'] | 'offline'

/** How many questions of this visit are behind an entry of the history, in its `state`. */
const DEPTH = 'entryDepth'
/** Going back to the first entry is one step of the browser; without an answer, go on. */
const BACK_LIMIT_MS = 1_000

/**
 * What somebody who came by a link has answered, in the memory of its page and nowhere
 * else, and the way between the questions. Each question is an entry of the history, so
 * that the back gesture of a phone goes one question back; the address says which question
 * and never an answer. What was typed leaves the page once, in the answer that is sent.
 */
@Injectable()
export class EntryVisit {
  private readonly router = inject(Router)
  private readonly location = inject(Location)
  private readonly gate = inject(TreeGate)
  private readonly store = inject(TreeStore)
  private readonly answers = inject(VisitorAnswers)
  private readonly wayBack = inject(WayBack)

  readonly side = signal<VisitorSide | null>(null)
  readonly name = signal('')
  readonly pending = signal<Pending | null>(null)
  readonly about = signal<AskedAbout | null>(null)
  readonly role = signal<{ steps: DescendantSteps; end: LineStep } | null>(null)
  readonly line = signal<DescendantLine | null>(null)
  /** What was looked for among the family. */
  readonly search = signal('')
  /** Telling in their own words: about a person, or about nobody of the tree. */
  readonly tells = signal<{ personId: string | null } | null>(null)
  readonly words = signal('')
  readonly ended = signal<VisitorEnding | null>(null)
  readonly outcome = signal<Outcome>('sending')
  /** Going into the tree: nothing is asked any more. */
  readonly leaving = signal(false)
  /** The last try to go into the tree ended here, as when a part of the app did not load. */
  readonly notOpened = signal(false)
  private isGone = false

  readonly progress = computed<EntryProgress>(() => ({
    ...{ hasSide: this.side() !== null, hasName: this.name().trim() !== '' },
    ...{ hasPending: this.pending() !== null, hasPerson: this.about() !== null },
    ...{ hasRole: this.role() !== null, hasLine: this.line() !== null },
    ...{ tells: this.tells() !== null, hasEnded: this.ended() !== null },
  }))

  /** The questions of this visit have begun. */
  readonly isAsking = signal(false)
  /** They had answered on an earlier visit, and correct it. */
  private asksAgain = false
  private said = 0

  constructor() {
    inject(DestroyRef).onDestroy(() => (this.isGone = true))
  }

  /** The next question, as a new entry of the history. */
  go(step: EntryStep): Promise<boolean> {
    return this.router.navigateByUrl(entryStepPath(this.store.slug() ?? '', step), {
      state: { [DEPTH]: this.depth() + 1 },
    })
  }

  /** The entry on screen is of another question than the one that can be asked. */
  stay(step: EntryStep): Promise<boolean> {
    const state = { [DEPTH]: this.depth() }
    return this.router.navigateByUrl(entryStepPath(this.store.slug() ?? '', step), {
      state,
      replaceUrl: true,
    })
  }

  /** Whether something is behind this question: another one, or the page that asked again. */
  canGoBack(): boolean {
    return this.depth() > 0 || this.asksAgain
  }

  /** One question back, with everything that was answered and typed. */
  back(): void {
    if (this.depth() > 0) this.location.back()
    else this.wayBack.go(`${treePath(this.store.slug() ?? '')}/${YOU_PATH}`)
  }

  /**
   * The first question begins: from here on what is chosen is an answer of this visit, and
   * no sign that somebody had answered before it.
   */
  begin(): void {
    if (this.isAsking()) return
    this.asksAgain = this.store.hasChosenViewer()
    this.isAsking.set(true)
  }

  /** The tree was closed: nothing that was typed or answered stays in the page. */
  forget(): void {
    this.said++
    this.isAsking.set(false)
    this.side.set(null)
    for (const text of [this.name, this.search, this.words]) text.set('')
    for (const one of [this.pending, this.about, this.role, this.line, this.tells, this.ended]) {
      one.set(null)
    }
  }

  /**
   * The kinship of somebody is asked: what was said of another counts no more. With one
   * answer possible, as for a grandfather among the grandparents, only through whom is.
   */
  ask(about: AskedAbout, gender: PersonRef['gender']): void {
    this.about.set(about)
    this.role.set(null)
    this.line.set(null)
    const [steps] = about.steps
    const isKnown = about.from === 'name' && about.steps.length === 1 && gender !== 'unknown'
    if (isKnown && steps > 1) {
      this.is(steps, gender === 'female' ? 'mother' : 'father')
      void this.go('through')
    } else {
      void this.go('kinship')
    }
  }

  /**
   * The way up to somebody is known. Whom else they descend from is asked only where the
   * tree has somebody beside that person.
   */
  climb(line: DescendantLine, hasPartners: boolean): void {
    const about = this.about()
    if (about === null) return
    this.line.set(line)
    if (about.partnerId === null && hasPartners) void this.go('partner')
    else this.descend(about.partnerId)
  }

  descend(partnerId: string | null): void {
    const [about, line] = [this.about(), this.line()]
    if (about === null || line === null) return
    void this.finish({
      kind: 'descendant',
      viewer: { personId: about.personId, line, partnerId },
    })
  }

  /** What somebody is to the visitor. The way up to a parent is whole; to the others it is asked. */
  is(steps: DescendantSteps, end: LineStep): void {
    this.role.set({ steps, end })
    this.line.set(steps === 1 ? [end] : null)
  }

  tell(personId: string | null): void {
    if (this.tells() !== null && this.tells()?.personId !== personId) this.words.set('')
    this.tells.set({ personId })
    void this.go('words')
  }

  /**
   * The answer, once somebody confirmed it: the tree is drawn from it here, and it is sent
   * to whoever keeps the tree. Without a connection it waits on the device, and nobody
   * waits for it.
   */
  async finish(ending: VisitorEnding): Promise<void> {
    const slug = this.store.slug()
    if (slug === null) return
    this.draw(ending)
    const answer = visitorAnswer({
      ...{ name: this.name(), side: this.side(), ending },
      descends: this.store.descendantViewer(),
    })
    const said = ++this.said
    this.ended.set(ending)
    this.outcome.set('sending')
    void this.go('result')
    const result = await this.answers.say(slug, answer)
    if (said !== this.said) return
    if (result.kind === 'locked') void this.gate.open(slug)
    this.outcome.set(outcomeOf(result))
  }

  /**
   * Into the tree, in place of the first entry of this visit: going back from there leaves
   * the tree and does not walk through the questions again. A tree that did not open leaves
   * them where they were, with their answer and `notOpened`. Says whether they are inside.
   */
  async enterTree(slug: string): Promise<boolean> {
    if (this.leaving()) return false
    this.leaving.set(true)
    this.notOpened.set(false)
    const depth = this.depth()
    if (depth > 0) await this.backBy(depth)
    const isInside = await this.router
      .navigateByUrl(treePath(slug), { replaceUrl: true })
      .catch(() => false)
    if (isInside || this.isGone) return isInside === true
    if (this.ended() !== null) await this.go('result')
    this.notOpened.set(true)
    this.leaving.set(false)
    return false
  }

  private draw(ending: VisitorEnding): void {
    const from = drawnFrom(ending)
    const isDrawn =
      from.kind === 'person'
        ? this.store.chooseViewer(from.personId)
        : from.kind === 'descendant' && this.store.chooseDescendantOf(from.viewer)
    if (!isDrawn) this.store.chooseBeside(from.kind === 'beside' ? from.personId : null)
  }

  private backBy(depth: number): Promise<void> {
    return new Promise((resolve) => {
      const done = () => {
        heard.unsubscribe()
        clearTimeout(limit)
        resolve()
      }
      const heard = this.router.events.subscribe((event) => {
        if (event instanceof NavigationEnd) done()
      })
      const limit = setTimeout(done, BACK_LIMIT_MS)
      this.location.historyGo(-depth)
    })
  }

  private depth(): number {
    const state = this.location.getState() as Record<string, unknown> | null
    const depth = state?.[DEPTH]
    return typeof depth === 'number' ? depth : 0
  }
}

function outcomeOf(result: SaidResult): Outcome {
  // Another tab had sent it already.
  if (result.kind === 'nothing') return 'sent'
  return result.kind === 'waiting' && result.why.kind === 'offline' ? 'offline' : result.kind
}
