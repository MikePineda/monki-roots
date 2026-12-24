import { inject } from '@adonisjs/core'
import db from '@adonisjs/lucid/services/db'
import type { TransactionClientContract } from '@adonisjs/lucid/types/database'
import OauthGrant from '#models/oauth_grant'
import Tree from '#models/tree'
import { affectedRows } from '#services/oauth/affected_rows'
import { Clock } from '#services/clock'
import { MAX_GRANTS_PER_TREE } from '#domain/oauth/limits'

/** Why a grant opens nothing. For the `WWW-Authenticate` of a client, never with details. */
export class GrantRefused extends Error {}

/** The assistants connected to each tree. */
@inject()
export class GrantRegistry {
  constructor(private readonly clock: Clock) {}

  /**
   * The tree a grant opens, asked again on every use: it has not been revoked, the
   * passphrase is still the one it was approved with, and the tree allows
   * assistants. Throws `GrantRefused`.
   */
  async treeOf(grant: OauthGrant): Promise<Tree> {
    if (grant.revokedAt !== null) throw new GrantRefused('The connection was revoked')
    const tree = await Tree.find(grant.treeId)
    if (tree === null || tree.passphraseGeneration !== grant.passphraseGeneration) {
      await this.revoke(grant.id)
      throw new GrantRefused('The connection was revoked')
    }
    if (!tree.assistantsAllowed) throw new GrantRefused('The tree takes no assistants')
    return tree
  }

  /** Whether this call is the one that ended it. */
  async revoke(grantId: number): Promise<boolean> {
    const ended = affectedRows(
      await db
        .from('oauth_grants')
        .where('id', grantId)
        .whereNull('revoked_at')
        .update({ revoked_at: this.clock.now().getTime() })
    )
    return ended === 1
  }

  /** Ends every connection of a tree and says how many there were. */
  async revokeAllOf(
    treeId: number,
    client: Pick<TransactionClientContract, 'from'> = db
  ): Promise<number> {
    const ended = affectedRows(
      await client
        .from('oauth_grants')
        .where('tree_id', treeId)
        .whereNull('revoked_at')
        .update({ revoked_at: this.clock.now().getTime() })
    )
    return ended
  }

  /** Newest first, with their client; the revoked ones too, until they are pruned. */
  of(tree: Tree): Promise<OauthGrant[]> {
    return OauthGrant.query()
      .where('tree_id', tree.id)
      .preload('oauthClient')
      .orderBy('id', 'desc')
      .exec()
  }

  /** Revokes the least recently used ones above the limit, never `keptId`. */
  async enforceLimit(
    treeId: number,
    keptId: number,
    trx: TransactionClientContract
  ): Promise<void> {
    const others: { id: number }[] = await trx
      .from('oauth_grants')
      .where('tree_id', treeId)
      .whereNull('revoked_at')
      .whereNot('id', keptId)
      .orderByRaw('coalesce(last_used_at, created_at) desc, id desc')
      .select('id')
    const surplus = others.slice(MAX_GRANTS_PER_TREE - 1).map(({ id }) => id)
    if (surplus.length === 0) return
    await trx
      .from('oauth_grants')
      .whereIn('id', surplus)
      .update({ revoked_at: this.clock.now().getTime() })
  }
}
