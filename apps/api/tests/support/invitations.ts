import { randomBytes } from 'node:crypto'
import { TreeInvitationFactory } from '#database/factories/tree_invitation_factory'
import { hashSecret, newSecret } from '#domain/oauth/secrets'
import type Tree from '#models/tree'
import TreeInvitation from '#models/tree_invitation'
import { encryptUnlocked } from '#tests/support/raw_http'

type State = 'expired' | 'usedUp' | 'withdrawn'

export interface MadeInvitation {
  invitation: TreeInvitation
  /** What the link carries. Only its hash is in the database. */
  secret: string
}

/** A link into `tree`, as the factory makes it, with a secret the test knows. */
export async function inviteTo(
  tree: Tree,
  states: State[] = [],
  attributes: Partial<TreeInvitation> = {}
): Promise<MadeInvitation> {
  const secret = newSecret('invitation')
  const factory = TreeInvitationFactory.merge({
    treeId: tree.id,
    passphraseGeneration: tree.passphraseGeneration,
    secretHash: hashSecret(secret),
    ...(await rootFor(attributes.parentInvitationId ?? null)),
    ...attributes,
  })
  for (const state of states) factory.apply(state)
  return { invitation: await factory.create(), secret }
}

/** The root of a link made by whoever came in through `parentId`, as `make` writes it. */
async function rootFor(parentId: number | null): Promise<Partial<TreeInvitation>> {
  if (parentId === null) return {}
  const parent = await TreeInvitation.findOrFail(parentId)
  return { rootInvitationId: parent.rootInvitationId ?? parent.id }
}

/** The `Cookie` header of a browser that came into `tree` with that link: a session of its own. */
export function linkCookieFor(tree: Tree, invitationId: number, issuedAt = Date.now()): string {
  const sid = randomBytes(16).toString('base64url')
  const entry = { treeId: tree.id, generation: tree.passphraseGeneration, issuedAt, invitationId }
  return encryptUnlocked([{ ...entry, sid }]).split(';')[0]
}

/** The same for one that typed the passphrase: a session of its own, like every new one. */
export function passphraseCookieFor(tree: Tree, issuedAt = Date.now()): string {
  const sid = randomBytes(16).toString('base64url')
  const entry = { treeId: tree.id, generation: tree.passphraseGeneration, issuedAt, sid }
  return encryptUnlocked([entry]).split(';')[0]
}
