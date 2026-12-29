import { DOCUMENT, Injectable, inject } from '@angular/core'
import type { RedeemInvitationRequest, TreeSummary } from '@monkiroots/shared'
import { readEntrySecret } from '../../domain/invitation/entry_link'
import { TreeGate } from '../tree/tree_gate'
import { TreeRequests } from './tree_requests'

/**
 * How coming in by a link ended.
 *
 * - `entered`: the tree is open in this browser and is loading, as after its passphrase.
 * - `noLink`: the address has no link in it. Nothing was sent.
 * - `closedLink`: this link no longer opens. The server says no more, and nobody asks.
 * - `tooMany`: too many tries from this network; the link is still in the address.
 * - `offline`, `failed`: no answer; the link is still in the address for another try.
 */
export type LinkEntryResult =
  | { kind: 'entered' }
  | { kind: 'noLink' }
  | { kind: 'closedLink' }
  | { kind: 'tooMany'; retryAfterSeconds: number }
  | { kind: 'offline' }
  | { kind: 'failed' }

/**
 * Coming into a tree by a personal link, `/t/:slug/invitacion#<secret>`. Reading the
 * address sends nothing: the secret is exchanged only when somebody asks to come in, so
 * that a preview, a reload or a shared screen spends no use of the link. The secret goes
 * in the body of that one request and nowhere else: not into another address, a title,
 * a log, an error or any storage, and out of this address as soon as it was used.
 */
@Injectable({ providedIn: 'root' })
export class LinkEntry {
  private readonly requests = inject(TreeRequests)
  private readonly gate = inject(TreeGate)
  private readonly window = inject(DOCUMENT).defaultView
  /** One exchange at a time: two presses of the button are one use of the link. */
  private entering: Promise<LinkEntryResult> | null = null

  /** Whether the address on screen carries a link. Sends nothing and keeps nothing. */
  hasLink(): boolean {
    return this.secret() !== null
  }

  /**
   * Exchanges the link of the address for the tree. A browser that is already inside with
   * this very link, such as a second tab, just comes in again: the server counts no new
   * use. One that has the passphrase keeps what it had.
   */
  enter(slug: string): Promise<LinkEntryResult> {
    this.entering ??= this.exchange(slug).finally(() => (this.entering = null))
    return this.entering
  }

  private async exchange(slug: string): Promise<LinkEntryResult> {
    const secret = this.secret()
    if (secret === null) return { kind: 'noLink' }
    const answered = await this.requests.write<TreeSummary>(
      ...(['POST', slug, '/invitations/redeem'] as const),
      { secret } satisfies RedeemInvitationRequest
    )
    if (answered.ok) {
      this.forgetLink()
      await this.gate.entered(answered.value)
      return { kind: 'entered' }
    }
    const { refusal } = answered
    switch (refusal.kind) {
      case 'closedLink':
        // It opens nothing any more: nothing is lost by taking it out of the address.
        this.forgetLink()
        return { kind: 'closedLink' }
      case 'tooMany':
        return refusal
      case 'offline':
        return { kind: 'offline' }
      default:
        return { kind: 'failed' }
    }
  }

  private secret(): string | null {
    return readEntrySecret(this.window?.location.hash ?? '')
  }

  /**
   * Takes the fragment out of the address in place: the entry of the history that had the
   * secret no longer has it, and going back or copying the address finds none.
   */
  private forgetLink(): void {
    const window = this.window
    if (!window || window.location.hash === '') return
    const { pathname, search } = window.location
    window.history.replaceState(window.history.state, '', `${pathname}${search}`)
  }
}
