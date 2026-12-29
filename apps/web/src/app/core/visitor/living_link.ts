import { Injectable, effect, inject } from '@angular/core'
import type { InvitationView } from '@monkiroots/shared'
import type { Refusal } from '../../domain/visitor/refusal'
import { UnfinishedWork } from '../app_update/unfinished_work'
import { TreeGate } from '../tree/tree_gate'
import { InvitationLinks, type MadeLink } from './invitation_links'

interface KeptAddress {
  slug: string
  id: number
  /** With its secret, in the memory of the page and nowhere else. */
  address: string
}

/**
 * The one link this device gives to the family. Asked again, it is the same link for as
 * long as it lets somebody in: whoever invites twice makes one link, not two.
 *
 * Only the answer that made a link has its secret, so its address is kept in the memory of
 * the page, for its tree only, until that tree is locked or gone here. It is never stored:
 * after a reload the next ask makes another link, and the one before still works and is in
 * the list. Nothing here rejects.
 */
@Injectable({ providedIn: 'root' })
export class LivingLink {
  private readonly links = inject(InvitationLinks)
  private readonly gate = inject(TreeGate)
  private readonly work = inject(UnfinishedWork)
  private kept: KeptAddress | null = null
  /** The one that is on its way: a second ask waits for it. */
  private asked: { slug: string; closed: number; link: Promise<MadeLink> } | null = null

  constructor() {
    effect(() => {
      this.gate.timesClosed()
      this.kept = null
    })
  }

  /** The link of this device that still works, as the server says now, or a new one. */
  async ask(slug: string): Promise<MadeLink> {
    const closed = this.gate.timesClosed()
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
    const { kept } = this
    if (kept?.slug === slug) {
      const known = await this.stillOpen(kept)
      // Of the time before a lock: its address is not given to whoever came in after it.
      if (known !== null && this.gate.timesClosed() !== closed) return { kind: 'locked' }
      if (known !== null && 'state' in known) {
        return { kind: 'made', invitation: known, address: kept.address }
      }
      if (known !== null) return known
    }
    const made = await this.links.make(slug)
    if (made.kind !== 'made') return made
    if (this.gate.timesClosed() !== closed) return { kind: 'locked' }
    this.kept = { slug, id: made.invitation.id, address: made.address }
    return made
  }

  /** `null` when it lets nobody in any more. */
  private async stillOpen({ slug, id }: KeptAddress): Promise<InvitationView | Refusal | null> {
    const listed = await this.links.list(slug)
    if (listed.kind !== 'listed') return listed
    return listed.invitations.find((one) => one.id === id && one.state === 'open') ?? null
  }
}
