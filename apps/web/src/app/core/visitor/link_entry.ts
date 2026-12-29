import { Location } from '@angular/common'
import { Injectable, inject } from '@angular/core'
import { Router } from '@angular/router'
import type { RedeemInvitationRequest, TreeSummary } from '@monkiroots/shared'
import { readEntrySecret } from '../../domain/invitation/entry_link'
import { TreeGate } from '../tree/tree_gate'
import { TreeRequests } from './tree_requests'

/**
 * How coming in by a link ended.
 *
 * - `entered`: the tree is open in this browser and is loading, as after its passphrase.
 * - `noLink`: neither the address nor this page has a link. Nothing was sent.
 * - `closedLink`: this link no longer opens. The server says no more, and nobody asks.
 * - `tooMany`: too many tries from this network; the page keeps the link for another try.
 * - `offline`, `failed`: no answer; the page keeps the link for another try.
 */
export type LinkEntryResult =
  | { kind: 'entered' }
  | { kind: 'noLink' }
  | { kind: 'closedLink' }
  | { kind: 'tooMany'; retryAfterSeconds: number }
  | { kind: 'offline' }
  | { kind: 'failed' }

/** How many times the Router is asked to drop the fragment while other navigations get in the way. */
const FORGET_TRIES = 3

/**
 * Coming into a tree by a personal link, `/t/:slug/invitacion#<secret>`. Reading the
 * address sends nothing: the secret is exchanged only when somebody asks to come in, so
 * that a preview, a reload or a shared screen spends no use of the link.
 *
 * The secret leaves the address before it is sent. Asking to come in takes it into the
 * memory of this page and has the Router go to the same address without its fragment,
 * in place (`replaceUrl`): from then on neither the address, the history nor what the
 * Router itself remembers holds it, so nothing writes it back when a later navigation
 * is refused or fails, and a relative who copies the address hands out no link. It then
 * goes in the body of one request and nowhere else: no other address, no title, no log,
 * no error and no storage. Without an answer the page keeps it for another try; a
 * reload forgets it, and the link itself still opens.
 */
@Injectable({ providedIn: 'root' })
export class LinkEntry {
  private readonly requests = inject(TreeRequests)
  private readonly gate = inject(TreeGate)
  private readonly router = inject(Router)
  private readonly location = inject(Location)
  /** The link that was taken out of the address and has no answer yet. */
  private kept: string | null = null
  /** One exchange at a time: two presses of the button are one use of the link. */
  private entering: Promise<LinkEntryResult> | null = null

  /** Whether there is a link to come in by: in the address, or kept from a try without an answer. Sends nothing. */
  hasLink(): boolean {
    return this.kept !== null || this.inAddress() !== null
  }

  /**
   * Exchanges the link for the tree. A browser that is already inside with this very
   * link, such as a second tab, just comes in again: the server counts no new use. One
   * that has the passphrase keeps what it had.
   */
  enter(slug: string): Promise<LinkEntryResult> {
    this.entering ??= this.exchange(slug).finally(() => (this.entering = null))
    return this.entering
  }

  private async exchange(slug: string): Promise<LinkEntryResult> {
    this.kept = this.inAddress() ?? this.kept
    await this.forgetLink()
    const secret = this.kept
    if (secret === null) return { kind: 'noLink' }
    const answered = await this.requests.write<TreeSummary>(
      ...(['POST', slug, '/invitations/redeem'] as const),
      { secret } satisfies RedeemInvitationRequest
    )
    if (answered.ok) {
      this.kept = null
      await this.gate.entered(answered.value)
      return { kind: 'entered' }
    }
    const { refusal } = answered
    switch (refusal.kind) {
      case 'closedLink':
        // It opens nothing any more: there is nothing to try again.
        this.kept = null
        return { kind: 'closedLink' }
      case 'tooMany':
        return refusal
      case 'offline':
        return { kind: 'offline' }
      default:
        return { kind: 'failed' }
    }
  }

  /** The link of the address on screen, as the browser has it. */
  private inAddress(): string | null {
    return readEntrySecret(this.fragmentOf(this.location.path(true)))
  }

  /**
   * Has the Router replace the address by itself without the fragment. The Router is
   * asked, and not the history: what it remembers of the address is what it writes back
   * when it undoes a navigation. Another navigation may cancel this one, so it is asked
   * again while either the address or the Router still has the link.
   */
  private async forgetLink(): Promise<void> {
    for (let tries = 0; tries < FORGET_TRIES; tries++) {
      const inRouter = readEntrySecret(this.fragmentOf(this.router.url)) !== null
      if (!inRouter && this.inAddress() === null) return
      const without = this.router.parseUrl(this.location.path(true))
      without.fragment = null
      await this.router.navigateByUrl(without, { replaceUrl: true }).catch(() => false)
    }
  }

  private fragmentOf(address: string): string {
    const at = address.indexOf('#')
    return at === -1 ? '' : address.slice(at)
  }
}
