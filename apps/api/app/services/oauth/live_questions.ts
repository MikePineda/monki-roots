import type { DatabaseQueryBuilderContract } from '@adonisjs/lucid/types/querybuilder'

/** Of the client in the query around it: those that somebody may be answering right now. */
export function liveQuestions(query: DatabaseQueryBuilderContract, now: number) {
  return query
    .from('oauth_authorization_requests')
    .whereColumn('oauth_authorization_requests.oauth_client_id', 'oauth_clients.id')
    .whereNull('decided_at')
    .where('expires_at', '>', now)
}
