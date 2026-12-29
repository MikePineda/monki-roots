import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import { Logger } from '@adonisjs/core/logger'
import { DEVICE_KEY_HEADER, invitationState } from '@monkiroots/shared'
import type { CreatedInvitation, InvitationList, TreeSummary } from '@monkiroots/shared'
import { readDeviceKey } from '#domain/device_key'
import { readInvitationSecret } from '#domain/invitation_secret'
import { readRowId } from '#domain/row_id'
import { TreeApiError } from '#exceptions/tree_api_error'
import Tree from '#models/tree'
import { Clock } from '#services/clock'
import { InvitationRegistry } from '#services/invitation_registry'
import { invitationView } from '#services/invitation_view'
import { RedeemAttempts } from '#services/redeem_attempts'
import { TreeDoor } from '#services/tree_door'
import { summarizeTree } from '#services/tree_summary'
import { UnlockCookie } from '#services/unlock_cookie'

/** What each reason for not making a link answers. */
const REFUSALS = {
  locked: 'E_TREE_NOT_FOUND',
  tree_full: 'E_TREE_INVITATIONS_FULL',
  guests_full: 'E_GUEST_INVITATIONS_FULL',
  guests_spent: 'E_TOO_MANY_GUEST_INVITATIONS',
} as const

/** How a link that was tried ended. Only `entered` and `already_inside` open the tree. */
type RedeemOutcome = 'entered' | 'already_inside' | 'unknown' | 'expired' | 'used_up' | 'withdrawn'

/** Links into a tree: coming in with one, and making, listing and withdrawing them. */
@inject()
export default class TreeInvitationsController {
  constructor(
    private readonly attempts: RedeemAttempts,
    private readonly clock: Clock,
    private readonly cookie: UnlockCookie,
    private readonly door: TreeDoor,
    private readonly invitations: InvitationRegistry,
    private readonly logger: Logger
  ) {}

  /**
   * Opens the tree for this browser as its passphrase does. Whatever opens nothing
   * gets one answer: no tree, no such link, another tree's, expired, used up,
   * withdrawn, or not a secret at all. The secret is read from the body only, never
   * from the address, and only its hash goes any further than this method.
   */
  async redeem(ctx: HttpContext): Promise<TreeSummary> {
    ctx.response.header('Cache-Control', 'no-store')
    const body: unknown = ctx.request.body()
    const secret = readInvitationSecret((body as { secret?: unknown } | null)?.secret)
    const tree = await Tree.findBy('slug', ctx.params.slug)

    const attempt = this.attempts.start(ctx, tree)
    const invitation = await this.invitations.findBySecret(tree, secret)
    const session = tree === null ? null : await this.cookie.session(ctx, tree)
    const said = (outcome: RedeemOutcome) =>
      this.logger.info(
        { invitation: { tree: tree?.id ?? null, id: invitation?.id ?? null, outcome } },
        'invitation redeem'
      )
    if (tree === null || invitation === null) {
      said('unknown')
      throw new TreeApiError('E_INVITATION_NOT_FOUND')
    }

    const state = invitationState(invitation, this.clock.now().getTime())
    // A browser that came in with this very link is inside, whatever became of the
    // link since: it is not counted again, and its session is not made any longer.
    const cameWithIt = session?.invitationId === invitation.id
    // One that has the passphrase keeps that session, which no link can take away.
    const hasThePassphrase = session?.invitationId === null
    if (session !== null && (cameWithIt || (hasThePassphrase && state === 'open'))) {
      attempt.succeeded()
      said('already_inside')
      return summarizeTree(tree, session)
    }
    if (state !== 'open' || !(await this.invitations.countUse(invitation, tree))) {
      // Lost to others who came at the same moment: used up, like any later visit.
      said(state === 'open' ? 'used_up' : state)
      throw new TreeApiError('E_INVITATION_NOT_FOUND')
    }

    attempt.succeeded()
    said('entered')
    return summarizeTree(tree, this.cookie.add(ctx, tree, invitation.id))
  }

  /** Takes `{}`: every link is the same. The secret is in this answer and in no other. */
  async store(ctx: HttpContext): Promise<CreatedInvitation> {
    ctx.response.header('Cache-Control', 'no-store')
    const { tree, session } = await this.door.inside(ctx)
    const deviceKey = requireDeviceKey(ctx)
    this.door.spend(ctx, 'invitations', session, 'E_TOO_MANY_INVITATIONS')

    const made = await this.invitations.make(tree, {
      deviceKey,
      parentInvitationId: session.invitationId,
    })
    if (made.refused !== null) {
      if (made.refused === 'guests_spent') {
        ctx.response.header('Retry-After', made.retryAfterSeconds)
      }
      throw new TreeApiError(REFUSALS[made.refused])
    }

    const { invitation, secret } = made
    this.logger.info(
      { invitation: { tree: tree.id, id: invitation.id, madeThrough: session.invitationId } },
      'invitation made'
    )
    ctx.response.status(201)
    return { invitation: invitationView(invitation, this.clock.now().getTime()), secret }
  }

  /** Those this device made, whichever way it came in this time. */
  async index(ctx: HttpContext): Promise<InvitationList> {
    ctx.response.header('Cache-Control', 'no-store')
    const { tree } = await this.door.inside(ctx)
    const made = await this.invitations.madeWith(tree, requireDeviceKey(ctx))
    const now = this.clock.now().getTime()
    return { invitations: made.map((invitation) => invitationView(invitation, now)) }
  }

  /** The same answer the second time. Another device's link is as good as none. */
  async destroy(ctx: HttpContext): Promise<void> {
    ctx.response.header('Cache-Control', 'no-store')
    const { tree } = await this.door.inside(ctx)
    const deviceKey = requireDeviceKey(ctx)
    const id = readRowId(ctx.params.id)
    const withdrawn =
      id === null ? null : await this.invitations.withdrawMadeWith(tree, id, deviceKey)
    if (withdrawn === null) throw new TreeApiError('E_INVITATION_NOT_FOUND')

    this.logger.info({ invitation: { tree: tree.id, id, withdrawn } }, 'invitation withdrawn')
    ctx.response.noContent()
  }
}

/** The key is read from its header only: an address stays in logs and in histories. */
function requireDeviceKey({ request }: HttpContext): string {
  const key = readDeviceKey(request.header(DEVICE_KEY_HEADER))
  if (key === null) throw new TreeApiError('E_DEVICE_KEY_REQUIRED')
  return key
}
