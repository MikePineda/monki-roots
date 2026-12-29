import { Location } from '@angular/common'
import { Injectable, inject } from '@angular/core'
import {
  NavigationCancel,
  NavigationEnd,
  NavigationError,
  NavigationSkipped,
  Router,
  type Event,
} from '@angular/router'
import type { RedeemInvitationRequest, TreeSummary } from '@monkiroots/shared'
import { readEntrySecret, type EntryLink } from '../../domain/invitation/entry_link'
import type { RefusalKind } from '../../domain/visitor/refusal'
import { TreeGate } from '../tree/tree_gate'
import { KeptLink } from './kept_link'
import { ADDRESS_LIMIT_MS } from './time_limits'
import { TreeRequests } from './tree_requests'

/**
 * How coming in by a link ended.
 *
 * - `entered`: the tree is open in this browser and is loading, as after its passphrase.
 * - `noLink`: neither the address nor this page has a link of this tree. Nothing was sent.
 * - `closedLink`: this link no longer opens. The server says no more, and nobody asks.
 * - `tooMany`: too many tries from this network; the page keeps the link for another try.
 * - `offline`: no answer; the page keeps the link for another try.
 * - `failed`: it did not work, and `hasLink` says whether another try may: the server
 *   failed, or the link could not be taken out of the address in time, and nothing was sent
 *   (both keep the link); or the server will never take the request, or the link was used
 *   and nothing could take it out of the address after that, and the link is forgotten. No
 *   tree opens on an address that has a link.
 */
export type LinkEntryResult =
  | { kind: 'entered' }
  | { kind: 'noLink' }
  | { kind: 'closedLink' }
  | { kind: 'tooMany'; retryAfterSeconds: number }
  | { kind: 'offline' }
  | { kind: 'failed' }

/** How many times the Router is asked to drop the fragment while other navigations get in the way. */
export const FORGET_TRIES = 3

/** What a later try may change: the link waits in the page. Any other refusal forgets it. */
const WAITS_FOR: readonly RefusalKind[] = ['offline', 'tooMany', 'full', 'failed']

/**
 * Coming into a tree by a personal link, `/t/:slug/invitacion#<secret>`. Reading the
 * address sends nothing: the secret is exchanged only when somebody asks to come in, so
 * that a preview, a reload or a shared screen spends no use of the link.
 *
 * The link is of one tree (`KeptLink`): it is never sent to the route of another, and a
 * link in the address is used before one that the page kept from an earlier try.
 *
 * The secret leaves the address before it is sent, and it is not sent while it is there.
 * Asking to come in has the Router go to the same address without its fragment, in place
 * (`replaceUrl`): from then on neither the address, this entry of the history nor what
 * the Router itself remembers holds it, so nothing writes it back when a later navigation
 * is refused or fails, and a relative who copies the address hands out no link. It then
 * goes in the body of one request and nowhere else: no other address, no title, no log, no
 * error and no storage. Without an answer the page keeps it for another try; a reload
 * forgets it, and the link itself still opens.
 *
 * Another entry of the history may still hold it: whoever opened the link, went to another
 * page and came in there finds it with the back button. No page can reach into those
 * entries, so a link that was used or refused for good is remembered as spent
 * (`KeptLink`), and whenever a navigation ends on an address that has it, the fragment is
 * taken out at once.
 */
@Injectable({ providedIn: 'root' })
export class LinkEntry {
  private readonly requests = inject(TreeRequests)
  private readonly gate = inject(TreeGate)
  private readonly router = inject(Router)
  private readonly location = inject(Location)
  private readonly kept = inject(KeptLink)
  /** One exchange at a time for a tree: two presses of the button are one use of the link. */
  private readonly entering = new Map<string, Promise<LinkEntryResult>>()

  constructor() {
    this.router.events.subscribe((event) => {
      if (event instanceof NavigationEnd && this.hasSpent()) {
        void this.takeOut(() => this.hasSpent())
      }
    })
  }

  /**
   * Whether there is a link to come into this tree by: in the address, or kept by the
   * page since the app started or since a try without an answer. Sends nothing.
   */
  hasLink(slug: string): boolean {
    return this.kept.of(slug) !== null
  }

  /**
   * Exchanges the link for the tree. A browser that is already inside with this very
   * link, such as a second tab, just comes in again: the server counts no new use. One
   * that has the passphrase keeps what it had.
   */
  enter(slug: string): Promise<LinkEntryResult> {
    const entering =
      this.entering.get(slug) ?? this.exchange(slug).finally(() => this.entering.delete(slug))
    this.entering.set(slug, entering)
    return entering
  }

  private async exchange(slug: string): Promise<LinkEntryResult> {
    const secret = this.kept.of(slug)
    if (secret === null) return { kind: 'noLink' }
    // While the address has it, it is not sent: whoever came in would have a link to copy.
    if (!(await this.takeOut(() => this.isInAddress()))) return { kind: 'failed' }
    const answered = await this.requests.write<TreeSummary>(
      ...(['POST', slug, '/invitations/redeem'] as const),
      { secret } satisfies RedeemInvitationRequest
    )
    if (answered.ok) {
      if (!(await this.spend({ slug, secret }))) return { kind: 'failed' }
      await this.gate.entered(answered.value)
      return { kind: 'entered' }
    }
    const { refusal } = answered
    // It opens nothing, or never as it was sent: there is nothing to try again.
    if (!WAITS_FOR.includes(refusal.kind)) await this.spend({ slug, secret })
    switch (refusal.kind) {
      case 'closedLink':
        return { kind: 'closedLink' }
      case 'tooMany':
        return refusal
      case 'offline':
        return { kind: 'offline' }
      default:
        return { kind: 'failed' }
    }
  }

  /**
   * Has the Router replace the address by itself without the fragment, and says whether
   * it is out of it. The Router is asked, and not the history: what it remembers of
   * the address is what it writes back when it undoes a navigation. A navigation that is
   * on its way is waited for and never cancelled by this one; another may cancel this
   * one, so it is asked again, `FORGET_TRIES` times at most, while either the address or
   * the Router still has the link (`isThere`). All of it takes `ADDRESS_LIMIT_MS` at most:
   * a navigation may never end, and then the link stays where it is.
   */
  private async takeOut(isThere: () => boolean): Promise<boolean> {
    let isLate = false
    let limit: ReturnType<typeof setTimeout> | undefined
    const late = new Promise<false>((resolve) => {
      limit = setTimeout(() => {
        isLate = true
        resolve(false)
      }, ADDRESS_LIMIT_MS)
    })
    const out = async () => {
      for (let tries = 0; tries < FORGET_TRIES; tries++) {
        await this.navigationEnded()
        if (isLate || !isThere()) return !isLate
        const without = this.router.parseUrl(this.location.path(true))
        without.fragment = null
        await this.router.navigateByUrl(without, { replaceUrl: true }).catch(() => false)
      }
      await this.navigationEnded()
      return !isThere()
    }
    try {
      return await Promise.race([out(), late])
    } finally {
      clearTimeout(limit)
    }
  }

  /** Whether the address on screen, or what the Router remembers of it, has a link. */
  private isInAddress(): boolean {
    return this.addresses().some((address) => readEntrySecret(fragmentOf(address)) !== null)
  }

  /**
   * This link is of no more use, and whether it is out of the address. Whoever went back to
   * its address before the answer came is on it now, and no navigation will end there again
   * to clean it. Where the Router cannot, because a navigation to that address never ends,
   * the bar is cleaned without it: the Router remembers the address of before, and if that
   * navigation ends after all the address is cleaned as for any other.
   */
  private async spend(link: EntryLink): Promise<boolean> {
    this.kept.spend(link)
    if (!this.hasSpent() || (await this.takeOut(() => this.hasSpent()))) return true
    const [path] = this.location.path(true).split('#')
    this.location.replaceState(path, '', this.location.getState())
    return !this.hasSpent()
  }

  /** Whether one of the two has a link that is spent. */
  private hasSpent(): boolean {
    return this.addresses().some((address) => this.kept.isSpentIn(address))
  }

  private addresses(): string[] {
    return [this.router.url, this.location.path(true)]
  }

  /**
   * Waits while the Router is on its way somewhere. It forgets the navigation in the
   * same turn in which it says how it ended, so one event is waited for at a time, and
   * whoever asks while it says so waits for the end of that turn first.
   */
  private async navigationEnded(): Promise<void> {
    await Promise.resolve()
    while (this.router.currentNavigation() !== null) {
      await new Promise<void>((resolve) => {
        const heard = this.router.events.subscribe((event) => {
          if (!isEnd(event)) return
          heard.unsubscribe()
          resolve()
        })
      })
    }
  }
}

function isEnd(event: Event): boolean {
  return [NavigationEnd, NavigationCancel, NavigationError, NavigationSkipped].some(
    (ended) => event instanceof ended
  )
}

function fragmentOf(address: string): string {
  const at = address.indexOf('#')
  return at === -1 ? '' : address.slice(at)
}
