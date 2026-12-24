import { inject } from '@adonisjs/core'
import db from '@adonisjs/lucid/services/db'
import type { TransactionClientContract } from '@adonisjs/lucid/types/database'
import type { DatabaseQueryBuilderContract } from '@adonisjs/lucid/types/querybuilder'
import OauthGrant from '#models/oauth_grant'
import Tree from '#models/tree'
import { affectedRows } from '#services/oauth/affected_rows'
import { Clock } from '#services/clock'
import { MAX_GRANTS_PER_TREE } from '#domain/oauth/limits'

/** Longer than a code lives, so a grant that waits for its first token is never taken for an empty one. */
const EMPTY_GRANT_MS = 60 * 60 * 1000

type WhichGrants = (grants: DatabaseQueryBuilderContract) => DatabaseQueryBuilderContract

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
    if (grant.expiresAt <= this.clock.now().getTime())
      throw new GrantRefused('The connection is over')
    if (!tree.assistantsAllowed) throw new GrantRefused('The tree takes no assistants')
    return tree
  }

  /** What `treeOf` would say, without ending anything: for a list. */
  isOpen(grant: OauthGrant, tree: Tree): boolean {
    return (
      grant.revokedAt === null &&
      grant.expiresAt > this.clock.now().getTime() &&
      grant.passphraseGeneration === tree.passphraseGeneration &&
      tree.assistantsAllowed
    )
  }

  /** The same for a call that had to wait: whatever was read before it waited may be old. */
  async treeNow(grantId: number): Promise<Tree> {
    const grant = await OauthGrant.find(grantId)
    if (grant === null) throw new GrantRefused('The connection was revoked')
    return this.treeOf(grant)
  }

  /** Whether this call is the one that ended it. */
  async revoke(grantId: number, trx?: TransactionClientContract): Promise<boolean> {
    return (await this.#end((grants) => grants.where('id', grantId), trx)) === 1
  }

  /** Ends every connection of a tree and says how many there were. */
  revokeAllOf(treeId: number, trx?: TransactionClientContract): Promise<number> {
    return this.#end((grants) => grants.where('tree_id', treeId), trx)
  }

  /**
   * Those without a token that still works, which nothing opens any more: nobody used them
   * for sixty days, or their year went by, because no token outlives its grant.
   */
  endThoseThatAreOver(): Promise<number> {
    const now = this.clock.now().getTime()
    return this.#end((grants) =>
      grants
        .where('created_at', '<', now - EMPTY_GRANT_MS)
        .whereNotExists((tokens) =>
          tokens
            .from('oauth_tokens')
            .whereColumn('oauth_tokens.oauth_grant_id', 'oauth_grants.id')
            .where('oauth_tokens.expires_at', '>', now)
        )
    )
  }

  /**
   * Their tokens go with them, the used ones too: they tell a replay, and there is nothing
   * left to end. The grant itself stays for the list of the owner. The write comes first,
   * so that SQLite gives its lock at once.
   */
  async #end(which: WhichGrants, client?: TransactionClientContract): Promise<number> {
    if (client === undefined) return db.transaction((trx) => this.#end(which, trx))
    const ended = affectedRows(
      await which(client.from('oauth_grants'))
        .whereNull('revoked_at')
        .update({ revoked_at: this.clock.now().getTime() })
    )
    for (const table of ['oauth_tokens', 'oauth_used_refresh_tokens']) {
      await client
        .from(table)
        .whereIn('oauth_grant_id', (query) =>
          which(query.from('oauth_grants')).whereNotNull('revoked_at').select('id')
        )
        .delete()
    }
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
      .where('expires_at', '>', this.clock.now().getTime())
      .orderByRaw('coalesce(last_used_at, created_at) desc, id desc')
      .select('id')
    const surplus = others.slice(MAX_GRANTS_PER_TREE - 1).map(({ id }) => id)
    if (surplus.length > 0) await this.#end((grants) => grants.whereIn('id', surplus), trx)
  }
}
