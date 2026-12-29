import { DOCUMENT, Injectable, inject } from '@angular/core'
import type { CreatedInvitation, InvitationList, InvitationView } from '@monkiroots/shared'
import { entryLinkAddress } from '../../domain/invitation/entry_link'
import type { Refusal } from '../../domain/visitor/refusal'
import { DeviceKey } from './device_key'
import { TreeRequests } from './tree_requests'

/**
 * A new link. `address` is the only place its secret is in, and the server never tells
 * it again: whoever makes a link copies or shares the address then, or makes another.
 */
export type MadeLink = { kind: 'made'; invitation: InvitationView; address: string } | Refusal

/**
 * The links this device made, newest first. `areRemembered` is false when the device
 * could not keep its key: the list is then of this visit only, and empty the next time.
 */
export type ListedLinks =
  { kind: 'listed'; invitations: InvitationView[]; areRemembered: boolean } | Refusal

/** `gone`: no such link of this device. Withdrawing one twice is `withdrawn` both times. */
export type WithdrawnLink = { kind: 'withdrawn' } | Refusal

/**
 * The links somebody inside a tree gives to relatives: making one, listing those of this
 * device and withdrawing one. The tree has to be open in this browser (`locked`
 * otherwise). No method rejects, and none keeps or logs a secret.
 */
@Injectable({ providedIn: 'root' })
export class InvitationLinks {
  private readonly requests = inject(TreeRequests)
  private readonly device = inject(DeviceKey)
  private readonly location = inject(DOCUMENT).location

  /**
   * `tooMany` with its wait (this session in an hour, or everybody who came in by a link
   * in a day), or `full` when the tree has as many open links as it may.
   */
  async make(slug: string): Promise<MadeLink> {
    const answered = await this.requests.write<CreatedInvitation>(
      ...(['POST', slug, '/invitations', {}] as const),
      { deviceKey: this.device.read() }
    )
    if (!answered.ok) return answered.refusal
    const { invitation, secret } = answered.value
    return {
      kind: 'made',
      invitation,
      address: entryLinkAddress(this.location.origin, slug, secret),
    }
  }

  async list(slug: string): Promise<ListedLinks> {
    const deviceKey = this.device.read()
    const answered = await this.requests.read<InvitationList>(slug, '/invitations', { deviceKey })
    if (!answered.ok) return answered.refusal
    const { invitations } = answered.value
    return { kind: 'listed', invitations, areRemembered: this.device.isKept() }
  }

  async withdraw(slug: string, invitationId: number): Promise<WithdrawnLink> {
    const answered = await this.requests.write<null>(
      ...(['DELETE', slug, `/invitations/${invitationId}`, null] as const),
      { deviceKey: this.device.read() }
    )
    if (answered.ok) return { kind: 'withdrawn' }
    // The code of a link that opens nothing: here it says that this device has no such link.
    return answered.refusal.kind === 'closedLink' ? { kind: 'gone' } : answered.refusal
  }
}
