import { DOCUMENT, Injectable, inject } from '@angular/core'
import type { InvitationView } from '@monkiroots/shared'
import { entryLinkAddress, readEntrySecret } from '../../domain/invitation/entry_link'
import type { Refusal } from '../../domain/visitor/refusal'
import { UnfinishedWork } from '../app_update/unfinished_work'
import { TreeGate } from '../tree/tree_gate'
import { InvitationLinks, type MadeLink } from './invitation_links'
import { LivingLinkStore } from './living_link_store'

/**
 * The one link this device gives to the family. Asked again, also after a reload, it is the
 * same link for as long as it lets somebody in: whoever invites twice makes one link, not two.
 *
 * What it takes to give it again is in `LivingLinkStore`, which says until when. A known link
 * is given only once the server has listed it as open. Nothing here rejects.
 */
@Injectable({ providedIn: 'root' })
export class LivingLink {
  private readonly links = inject(InvitationLinks)
  private readonly store = inject(LivingLinkStore)
  private readonly gate = inject(TreeGate)
  private readonly work = inject(UnfinishedWork)
  private readonly location = inject(DOCUMENT).location
  /** The one that is on its way: a second ask waits for it. */
  private asked: { slug: string; closed: number; link: Promise<MadeLink> } | null = null

  /** The link of this device that still works, as the server says now, or a new one. */
  async ask(slug: string): Promise<MadeLink> {
    const closed = this.gate.timesClosed(slug)
    if (this.asked?.slug === slug && this.asked.closed === closed) return this.asked.link
    const done = this.work.begin()
    const asked = { slug, closed, link: this.find(slug, closed) }
    this.asked = asked
    return asked.link.finally(() => {
      done()
      if (this.asked === asked) this.asked = null
    })
  }

  private async find(slug: string, closed: number): Promise<MadeLink> {
    const kept = this.store.read(slug)
    if (kept !== null) {
      const known = await this.stillOpen(slug, kept.id)
      // Of the time before a lock: its address is not given to whoever came in after it.
      if (known !== null && this.gate.timesClosed(slug) !== closed) return { kind: 'locked' }
      if (known !== null && 'state' in known) {
        const address = entryLinkAddress(this.location.origin, slug, kept.secret)
        return { kind: 'made', invitation: known, address }
      }
      if (known !== null) return known
    }
    const forgotten = this.store.timesForgotten(slug)
    const made = await this.links.make(slug)
    if (made.kind !== 'made') return made
    if (this.gate.timesClosed(slug) !== closed) return { kind: 'locked' }
    const { id, expiresAt } = made.invitation
    const secret = readEntrySecret(new URL(made.address).hash)
    // Somebody came in by another link meanwhile: this one works, and is not the device's.
    const isOfThisVisit = this.store.timesForgotten(slug) === forgotten
    if (secret !== null && isOfThisVisit) this.store.write(slug, { id, secret, expiresAt })
    return made
  }

  /** `null` when it lets nobody in any more. */
  private async stillOpen(slug: string, id: number): Promise<InvitationView | Refusal | null> {
    const listed = await this.links.list(slug)
    if (listed.kind !== 'listed') return listed
    return listed.invitations.find((one) => one.id === id && one.state === 'open') ?? null
  }
}
