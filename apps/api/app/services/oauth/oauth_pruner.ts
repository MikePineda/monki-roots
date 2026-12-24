import { inject } from '@adonisjs/core'
import db from '@adonisjs/lucid/services/db'
import { REFRESH_RETRY_MS, REVOKED_GRANT_MS, UNGRANTED_CLIENT_MS } from '#domain/oauth/limits'
import { Clock } from '#services/clock'
import { GrantRegistry } from '#services/oauth/grant_registry'
import { liveQuestions } from '#services/oauth/live_questions'

/**
 * Deletes what no request would accept any more. It runs with the writes that make
 * the tables grow (registering, asking, approving, giving tokens) and when the owner looks
 * at the connections. Nothing calls it by itself: a server that nobody asks cleans nothing.
 */
@inject()
export class OauthPruner {
  constructor(
    private readonly clock: Clock,
    private readonly grants: GrantRegistry
  ) {}

  async prune(): Promise<void> {
    const now = this.clock.now().getTime()
    await db
      .from('oauth_authorization_requests')
      .where('expires_at', '<', now)
      .where((query) => query.whereNull('code_expires_at').orWhere('code_expires_at', '<', now))
      .delete()
    // Never the used refresh tokens: they tell a replay, and go with their grant.
    await db.from('oauth_tokens').where('expires_at', '<', now).delete()
    await this.forgetSalts()
    // The owner sees for a while what ended, whatever ended it.
    await this.grants.endThoseThatAreOver()
    await db
      .from('oauth_grants')
      .where('revoked_at', '<', now - REVOKED_GRANT_MS)
      .delete()
    await db
      .from('oauth_clients')
      .whereNull('last_granted_at')
      .where('created_at', '<', now - UNGRANTED_CLIENT_MS)
      .whereNotExists((query) => liveQuestions(query, now))
      .delete()
  }

  /** Of the refresh tokens that are too old for a retry: nobody may ask for their pair any more. */
  async forgetSalts(): Promise<void> {
    await db
      .from('oauth_used_refresh_tokens')
      .whereNotNull('salt')
      .where('used_at', '<=', this.clock.now().getTime() - REFRESH_RETRY_MS)
      .update({ salt: null })
  }
}
