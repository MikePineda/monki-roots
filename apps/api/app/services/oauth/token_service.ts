import { inject } from '@adonisjs/core'
import db from '@adonisjs/lucid/services/db'
import type { TransactionClientContract } from '@adonisjs/lucid/types/database'
import OauthAuthorizationRequest from '#models/oauth_authorization_request'
import OauthClient from '#models/oauth_client'
import OauthGrant from '#models/oauth_grant'
import OauthToken from '#models/oauth_token'
import type Tree from '#models/tree'
import { affectedRows } from '#services/oauth/affected_rows'
import { isCodeVerifier, pkceS256Matches } from '#domain/oauth/pkce'
import { sameResource } from '#domain/oauth/resource'
import { hashSecret, newSecret, successorSecret, SECRET_PREFIXES } from '#domain/oauth/secrets'
import { Clock } from '#services/clock'
import { GrantRefused, GrantRegistry } from '#services/oauth/grant_registry'
import {
  MAX_TOKENS_PER_GRANT,
  OAUTH_LIFETIMES,
  REFRESH_RETRY_MS,
  SCOPE,
} from '#domain/oauth/limits'
import { OauthPruner } from '#services/oauth/oauth_pruner'
import { oauthUrls } from '#services/oauth/oauth_urls'
import env from '#start/env'
import { OAuthProtocolError } from '#services/oauth/oauth_protocol_error'

/** RFC 6749 §5.1. */
export interface TokenResponse {
  access_token: string
  token_type: 'Bearer'
  /** In seconds. */
  expires_in: number
  refresh_token: string
  scope: string
}

/** What an access token opens. */
export interface AuthenticatedAccess {
  grantId: number
  tree: Tree
  clientId: string
  /** Epoch milliseconds. */
  expiresAt: number
}

/** `last_used_at` is for a person who reads a list: once a minute is enough. */
const USE_NOTED_EVERY_MS = 60_000

const text = (value: unknown) => (typeof value === 'string' && value !== '' ? value : undefined)
const invalidGrant = (description: string) => new OAuthProtocolError('invalid_grant', description)

/**
 * The token endpoint, and the check of the tokens it hands out.
 *
 * A code is checked first and spent last, so a caller that fails a check changes
 * nothing: having seen a code is not enough to burn it. Spending is one
 * conditional UPDATE in the transaction that makes the new tokens. A code that
 * comes twice is a theft and ends the grant. So is a refresh token, unless it
 * comes back within `REFRESH_RETRY_MS` and the pair it gave has not refreshed yet: that
 * is a client that lost the answer, and it gets the same pair again. So a grant has one
 * chain of tokens, and two holders of a token collide at the next refresh.
 */
@inject()
export class TokenService {
  constructor(
    private readonly clock: Clock,
    private readonly grants: GrantRegistry,
    private readonly pruner: OauthPruner
  ) {}

  async exchange(params: Record<string, unknown>): Promise<TokenResponse> {
    const tokens = await this.#exchange(params)
    await this.pruner.prune()
    return tokens
  }

  #exchange(params: Record<string, unknown>): Promise<TokenResponse> {
    if (params.grant_type === 'authorization_code') return this.#exchangeCode(params)
    if (params.grant_type === 'refresh_token') return this.#refresh(params)
    throw new OAuthProtocolError(
      'unsupported_grant_type',
      'grant_type must be authorization_code or refresh_token'
    )
  }

  async #exchangeCode(params: Record<string, unknown>): Promise<TokenResponse> {
    const code = required(params, 'code')
    const clientId = required(params, 'client_id')
    const verifier = required(params, 'code_verifier')
    const client = await OauthClient.findBy('client_id', clientId)
    if (client === null) throw new OAuthProtocolError('invalid_client', 'Unknown client')
    requireResource(params.resource)

    const request = await OauthAuthorizationRequest.findBy('code_hash', hashSecret(code))
    if (request === null || request.oauthGrantId === null) {
      throw invalidGrant('The code is invalid, expired or was already used')
    }
    if (request.oauthClientId !== client.id) {
      throw invalidGrant('The code belongs to another client')
    }
    // OAuth 2.1 no longer sends it; whoever does must send the same one.
    const redirectUri = text(params.redirect_uri)
    if (redirectUri !== undefined && redirectUri !== request.redirectUri) {
      throw invalidGrant('redirect_uri does not match the authorization request')
    }
    if (!isCodeVerifier(verifier) || !pkceS256Matches(verifier, request.codeChallenge)) {
      throw invalidGrant('code_verifier does not match the code_challenge')
    }

    const grantId = request.oauthGrantId
    const now = this.clock.now().getTime()
    if (request.codeUsedAt === null && request.codeExpiresAt! <= now) {
      throw invalidGrant('The code expired')
    }
    await this.#requireOpen(grantId)
    const issued = await db.transaction(async (trx) => {
      const spent = affectedRows(
        await trx
          .from('oauth_authorization_requests')
          .where('id', request.id)
          .whereNull('code_used_at')
          .update({ code_used_at: now })
      )
      return spent === 1 ? this.#issue(grantId, newPair(), trx) : null
    })
    if (issued !== null) return issued
    await this.grants.revoke(grantId)
    throw invalidGrant('The code is invalid, expired or was already used')
  }

  async #refresh(params: Record<string, unknown>): Promise<TokenResponse> {
    const refreshToken = required(params, 'refresh_token')
    const clientId = required(params, 'client_id')
    const known = await this.#find(refreshToken, 'refresh')
    if (known === null) throw invalidGrant('The refresh token is invalid')
    if (clientId !== known.oauthGrant.oauthClient.clientId) {
      throw invalidGrant('The refresh token belongs to another client')
    }
    requireResource(params.resource)
    const now = this.clock.now().getTime()
    if (known.expiresAt <= now) throw invalidGrant('The refresh token expired')
    await this.#requireOpen(known.oauthGrantId)

    const next = successorsOf(refreshToken)
    const issued = await db.transaction(async (trx) => {
      const spent = affectedRows(
        await trx
          .from('oauth_tokens')
          .where('id', known.id)
          .whereNull('used_at')
          .update({ used_at: now })
      )
      return spent === 1 ? this.#issue(known.oauthGrantId, next, trx) : null
    })
    return issued ?? this.#repeat(known, next)
  }

  /** A refresh token that was used before: the pair it gave, for a retry, or the end of the grant. */
  async #repeat(used: OauthToken, next: TokenPair): Promise<TokenResponse> {
    await used.refresh()
    const now = this.clock.now().getTime()
    const given = {
      access: await this.#find(next.access, 'access'),
      refresh: await this.#find(next.refresh, 'refresh'),
    }
    const isRetry =
      used.usedAt! > now - REFRESH_RETRY_MS && given.access !== null && given.refresh !== null
    // Whoever refreshed with the new pair had the answer: this is somebody else.
    if (isRetry && given.refresh!.usedAt === null) {
      return tokenResponse(next, given.access!.expiresAt - now)
    }
    await this.grants.revoke(used.oauthGrantId)
    throw invalidGrant('The refresh token was already used')
  }

  /** RFC 7009: ends the grant behind either token of a client, and says nothing about any other text. */
  async revoke(params: Record<string, unknown>): Promise<void> {
    const token = required(params, 'token')
    const clientId = required(params, 'client_id')
    const known = await this.#find(token)
    if (known === null || clientId !== known.oauthGrant.oauthClient.clientId) return
    await this.grants.revoke(known.oauthGrantId)
  }

  /** Throws `GrantRefused` for whatever does not open a tree right now. */
  async authenticate(token: string): Promise<AuthenticatedAccess> {
    const known = token.startsWith(SECRET_PREFIXES.access)
      ? await this.#find(token, 'access')
      : null
    const now = this.clock.now().getTime()
    if (known === null) throw new GrantRefused('Unknown access token')
    if (known.expiresAt <= now) throw new GrantRefused('The access token expired')
    const { oauthGrant: grant, expiresAt } = known
    const tree = await this.grants.treeOf(grant)
    if (grant.lastUsedAt === null || grant.lastUsedAt <= now - USE_NOTED_EVERY_MS) {
      await db.from('oauth_grants').where('id', grant.id).update({ last_used_at: now })
    }
    return { grantId: grant.id, tree, clientId: grant.oauthClient.clientId, expiresAt }
  }

  #find(token: string, kind?: OauthToken['kind']): Promise<OauthToken | null> {
    return OauthToken.query()
      .where('token_hash', hashSecret(token))
      .if(kind, (query) => query.where('kind', kind!))
      .preload('oauthGrant', (grant) => grant.preload('oauthClient'))
      .first()
  }

  async #requireOpen(grantId: number): Promise<void> {
    try {
      await this.grants.treeOf(await OauthGrant.findOrFail(grantId))
    } catch (error) {
      if (error instanceof GrantRefused) throw invalidGrant(error.message)
      throw error
    }
  }

  /** Reads the grant again in the transaction: one revoked meanwhile gets nothing. */
  async #issue(
    grantId: number,
    secrets: TokenPair,
    trx: TransactionClientContract
  ): Promise<TokenResponse> {
    const grant: { expires_at: number } | null = await trx
      .from('oauth_grants')
      .where('id', grantId)
      .whereNull('revoked_at')
      .select('expires_at')
      .first()
    if (!grant) throw invalidGrant('The connection was revoked')
    const now = this.clock.now().getTime()
    // No token outlives its grant.
    const endOf = (kind: keyof TokenPair) => Math.min(now + OAUTH_LIFETIMES[kind], grant.expires_at)
    for (const kind of ['access', 'refresh'] as const) {
      await OauthToken.create(
        {
          oauthGrantId: grantId,
          kind,
          tokenHash: hashSecret(secrets[kind]),
          expiresAt: endOf(kind),
          createdAt: now,
        },
        { client: trx }
      )
    }
    await deleteOldestTokens(grantId, trx)
    return tokenResponse(secrets, endOf('access') - now)
  }
}

type TokenPair = Record<'access' | 'refresh', string>

const newPair = (): TokenPair => ({ access: newSecret('access'), refresh: newSecret('refresh') })

/** What a refresh token gives, the same however often it is asked. */
function successorsOf(refreshToken: string): TokenPair {
  const key = env.get('APP_KEY').release()
  return {
    access: successorSecret('access', refreshToken, key),
    refresh: successorSecret('refresh', refreshToken, key),
  }
}

function tokenResponse({ access, refresh }: TokenPair, lifetimeMs: number): TokenResponse {
  return {
    access_token: access,
    token_type: 'Bearer',
    expires_in: Math.floor(lifetimeMs / 1000),
    refresh_token: refresh,
    scope: SCOPE,
  }
}

async function deleteOldestTokens(grantId: number, trx: TransactionClientContract): Promise<void> {
  await trx
    .from('oauth_tokens')
    .whereIn('id', (query) =>
      query
        .from('oauth_tokens')
        .select('id')
        .where('oauth_grant_id', grantId)
        .orderBy('id', 'desc')
        // SQLite takes no offset without a limit.
        .limit(-1)
        .offset(MAX_TOKENS_PER_GRANT)
    )
    .delete()
}

function required(params: Record<string, unknown>, name: string): string {
  const value = text(params[name])
  if (value === undefined) throw new OAuthProtocolError('invalid_request', `${name} is required`)
  return value
}

function requireResource(value: unknown): void {
  if (value === undefined || value === null) return
  const { resource } = oauthUrls()
  if (typeof value !== 'string' || !sameResource(value, resource)) {
    throw new OAuthProtocolError('invalid_target', `resource must be ${resource}`)
  }
}
