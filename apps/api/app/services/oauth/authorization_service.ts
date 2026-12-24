import { inject } from '@adonisjs/core'
import db from '@adonisjs/lucid/services/db'
import OauthAuthorizationRequest from '#models/oauth_authorization_request'
import OauthClient from '#models/oauth_client'
import OauthGrant from '#models/oauth_grant'
import type Tree from '#models/tree'
import { affectedRows } from '#services/oauth/affected_rows'
import { isCodeChallenge } from '#domain/oauth/pkce'
import { clientTrust, redirectUriMatches, withQuery } from '#domain/oauth/redirect_uri'
import { sameResource } from '#domain/oauth/resource'
import { hashSecret, newSecret } from '#domain/oauth/secrets'
import { AuthorizeRefusal } from '#exceptions/authorize_refusal'
import { TreeApiError } from '#exceptions/tree_api_error'
import { Clock } from '#services/clock'
import { GrantRegistry } from '#services/oauth/grant_registry'
import { MAX_PENDING_REQUESTS_PER_CLIENT, OAUTH_LIFETIMES } from '#domain/oauth/limits'
import { oauthUrls } from '#services/oauth/oauth_urls'
import { OauthPruner } from '#services/oauth/oauth_pruner'

const MAX_STATE_LENGTH = 1000

const text = (value: unknown) => (typeof value === 'string' && value !== '' ? value : undefined)

/**
 * The code flow up to the code: OAuth 2.1 with PKCE S256, `resource` (RFC 8707)
 * and `iss` (RFC 9207).
 *
 * A question is parked behind an opaque id that only the browser sees, waits for
 * a person on the consent page, and is decided by one conditional UPDATE, so two
 * decisions at once have one winner. One that is unknown, expired or decided
 * answers the same.
 */
@inject()
export class AuthorizationService {
  constructor(
    private readonly clock: Clock,
    private readonly grants: GrantRegistry,
    private readonly pruner: OauthPruner
  ) {}

  /**
   * Where the browser goes next: the consent page, or back to the client with an
   * error. Throws `AuthorizeRefusal` for what must not be sent anywhere.
   */
  async park(query: Record<string, unknown>, browser: string): Promise<string> {
    const clientId = text(query.client_id)
    const client = clientId ? await OauthClient.findBy('client_id', clientId) : null
    if (client === null) throw new AuthorizeRefusal('E_UNKNOWN_CLIENT')
    const redirectUri = text(query.redirect_uri)
    if (!redirectUri || !redirectUriMatches(client.redirectUris, redirectUri)) {
      throw new AuthorizeRefusal('E_UNKNOWN_REDIRECT_URI')
    }

    const state = text(query.state)
    const problem = problemOf(query, state)
    if (problem !== null) {
      // Anybody can register a client. Sending the browser of one we do not know on
      // its way before a person has seen its address would make this an open redirect.
      if (clientTrust(redirectUri, null).trust === 'unknown') {
        throw new AuthorizeRefusal('E_INVALID_AUTHORIZE_REQUEST')
      }
      const [error, description] = problem
      return withQuery(redirectUri, {
        error,
        error_description: description,
        state: isTooLong(state) ? undefined : state,
        iss: oauthUrls().issuer,
      })
    }

    await this.pruner.prune()
    const now = this.clock.now().getTime()
    const requestId = newSecret('request')
    await OauthAuthorizationRequest.create({
      requestHash: hashSecret(requestId),
      browserHash: hashSecret(browser),
      oauthClientId: client.id,
      redirectUri,
      state: state ?? null,
      codeChallenge: query.code_challenge as string,
      expiresAt: now + OAUTH_LIFETIMES.request,
      createdAt: now,
    })
    await deleteOldestPending(client.id)
    return withQuery(oauthUrls().consent, { request: requestId })
  }

  /**
   * The question behind an id, with its client, for the browser it was asked in. Throws
   * `E_REQUEST_NOT_FOUND`.
   */
  async pending(requestId: string, browser: string | null): Promise<OauthAuthorizationRequest> {
    const request = await OauthAuthorizationRequest.query()
      .where('request_hash', hashSecret(requestId))
      .where('browser_hash', hashSecret(browser ?? ''))
      .whereNull('decided_at')
      .where('expires_at', '>', this.clock.now().getTime())
      .preload('oauthClient')
      .first()
    if (request === null) throw new TreeApiError('E_REQUEST_NOT_FOUND')
    return request
  }

  /** Connects the client to `tree`, whose passphrase was just proven, and answers where the code goes. */
  async approve(requestId: string, browser: string | null, tree: Tree): Promise<string> {
    const code = newSecret('code')
    const now = this.clock.now().getTime()
    const request = await this.pending(requestId, browser)

    await db.transaction(async (trx) => {
      const decided = affectedRows(
        await trx
          .from('oauth_authorization_requests')
          .where('id', request.id)
          .whereNull('decided_at')
          .where('expires_at', '>', now)
          .update({ decided_at: now })
      )
      if (decided !== 1) throw new TreeApiError('E_REQUEST_NOT_FOUND')
      const grant = await OauthGrant.create(
        {
          treeId: tree.id,
          oauthClientId: request.oauthClientId,
          redirectUri: request.redirectUri,
          passphraseGeneration: tree.passphraseGeneration,
          expiresAt: now + OAUTH_LIFETIMES.grant,
          createdAt: now,
        },
        { client: trx }
      )
      await trx
        .from('oauth_authorization_requests')
        .where('id', request.id)
        .update({
          oauth_grant_id: grant.id,
          code_hash: hashSecret(code),
          code_expires_at: now + OAUTH_LIFETIMES.code,
        })
      await trx
        .from('oauth_clients')
        .where('id', request.oauthClientId)
        .update({ last_granted_at: now })
      await this.grants.enforceLimit(tree.id, grant.id, trx)
    })
    await this.pruner.prune()
    return withQuery(request.redirectUri, {
      code,
      state: request.state,
      iss: oauthUrls().issuer,
    })
  }

  async deny(requestId: string, browser: string | null): Promise<string> {
    const request = await this.pending(requestId, browser)
    const decided = affectedRows(
      await db
        .from('oauth_authorization_requests')
        .where('id', request.id)
        .whereNull('decided_at')
        .update({ decided_at: this.clock.now().getTime() })
    )
    if (decided !== 1) throw new TreeApiError('E_REQUEST_NOT_FOUND')
    return withQuery(request.redirectUri, {
      error: 'access_denied',
      error_description: 'The person declined the connection',
      state: request.state,
      iss: oauthUrls().issuer,
    })
  }
}

const isTooLong = (state: string | undefined) =>
  state !== undefined && state.length > MAX_STATE_LENGTH

/** What is wrong with a question whose client and address are right: the error and why. */
function problemOf(
  query: Record<string, unknown>,
  state: string | undefined
): [error: string, description: string] | null {
  if (isTooLong(state)) return ['invalid_request', 'state is too long']
  if (query.response_type !== 'code') {
    return ['unsupported_response_type', 'Only response_type=code is supported']
  }
  if (!isCodeChallenge(query.code_challenge) || query.code_challenge_method !== 'S256') {
    return ['invalid_request', 'PKCE is required: send code_challenge with method S256']
  }
  const { resource } = oauthUrls()
  if (
    query.resource !== undefined &&
    (typeof query.resource !== 'string' || !sameResource(query.resource, resource))
  ) {
    return ['invalid_target', `resource must be ${resource}`]
  }
  return null
}

/** A client id is public: without a limit, whoever knows one could park rows for ever. */
async function deleteOldestPending(clientId: number): Promise<void> {
  await db
    .from('oauth_authorization_requests')
    .whereIn('id', (query) =>
      query
        .from('oauth_authorization_requests')
        .select('id')
        .where('oauth_client_id', clientId)
        .whereNull('decided_at')
        .orderBy('id', 'desc')
        .limit(-1)
        .offset(MAX_PENDING_REQUESTS_PER_CLIENT)
    )
    .delete()
}
