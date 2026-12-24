import { inject } from '@adonisjs/core'
import db from '@adonisjs/lucid/services/db'
import { REVOKED_GRANT_MS, UNGRANTED_CLIENT_MS } from '#domain/oauth/limits'
import { Clock } from '#services/clock'
import { liveQuestions } from '#services/oauth/live_questions'

/** Longer than a code lives, so a grant that waits for its first token is never taken for an empty one. */
const EMPTY_GRANT_MS = 60 * 60 * 1000

/**
 * Deletes what no request would accept any more. It runs with the writes that make
 * the tables grow (registering, asking, approving, giving tokens), so it needs no scheduler.
 */
@inject()
export class OauthPruner {
  constructor(private readonly clock: Clock) {}

  async prune(): Promise<void> {
    const now = this.clock.now().getTime()
    await db
      .from('oauth_authorization_requests')
      .where('expires_at', '<', now)
      .where((query) => query.whereNull('code_expires_at').orWhere('code_expires_at', '<', now))
      .delete()
    // Never the used refresh tokens: they tell a replay, and go with their grant.
    await db.from('oauth_tokens').where('expires_at', '<', now).delete()
    await db
      .from('oauth_grants')
      .where('created_at', '<', now - EMPTY_GRANT_MS)
      .whereNotExists((query) =>
        query.from('oauth_tokens').whereColumn('oauth_tokens.oauth_grant_id', 'oauth_grants.id')
      )
      .delete()
    await db
      .from('oauth_grants')
      .where((query) =>
        query
          .where('revoked_at', '<', now - REVOKED_GRANT_MS)
          .orWhere('expires_at', '<', now - REVOKED_GRANT_MS)
      )
      .delete()
    await db
      .from('oauth_clients')
      .whereNull('last_granted_at')
      .where('created_at', '<', now - UNGRANTED_CLIENT_MS)
      .whereNotExists((query) => liveQuestions(query, now))
      .delete()
  }
}
