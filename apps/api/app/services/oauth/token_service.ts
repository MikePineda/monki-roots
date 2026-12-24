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
import { hashSecret, newSecret, SECRET_PREFIXES } from '#domain/oauth/secrets'
import { Clock } from '#services/clock'
import { GrantRefused, GrantRegistry } from '#services/oauth/grant_registry'
import { MAX_REFRESH_RETRIES, OAUTH_LIFETIMES, REFRESH_RETRY_MS, SCOPE } from '#domain/oauth/limits'
import { oauthUrls } from '#services/oauth/oauth_urls'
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
 * comes back within `REFRESH_RETRY_MS`: that is a client that lost the answer,
 * and it gets another pair, `MAX_REFRESH_RETRIES` times at most.
 */
@inject()
export class TokenService {
  constructor(
    private readonly clock: Clock,
    private readonly grants: GrantRegistry
  ) {}

  exchange(params: Record<string, unknown>): Promise<TokenResponse> {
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
      return spent === 1 ? this.#issue(grantId, trx) : null
    })
    if (issued !== null) return issued
    await this.grants.revoke(grantId)
    throw invalidGrant('The code is invalid, expired or was already used')
  }

  async #refresh(params: Record<string, unknown>): Promise<TokenResponse> {
    const refreshToken = required(params, 'refresh_token')
    const known = await this.#find(refreshToken, 'refresh')
    if (known === null) throw invalidGrant('The refresh token is invalid')
    const clientId = text(params.client_id)
    if (clientId !== undefined && clientId !== known.oauthGrant.oauthClient.clientId) {
      throw invalidGrant('The refresh token belongs to another client')
    }
    requireResource(params.resource)
    const now = this.clock.now().getTime()
    if (known.expiresAt <= now) throw invalidGrant('The refresh token expired')
    await this.#requireOpen(known.oauthGrantId)

    const issued = await db.transaction(async (trx) => {
      const token = () => trx.from('oauth_tokens').where('id', known.id)
      const spent = affectedRows(await token().whereNull('used_at').update({ used_at: now }))
      if (spent !== 1) {
        const retried = affectedRows(
          await token()
            .where('used_at', '>', now - REFRESH_RETRY_MS)
            .where('retry_count', '<', MAX_REFRESH_RETRIES)
            .increment('retry_count', 1)
        )
        if (retried !== 1) return null
      }
      return this.#issue(known.oauthGrantId, trx)
    })
    if (issued !== null) return issued

    await known.refresh()
    // Within the window it is a client that asks too often, not a thief.
    if (known.usedAt! <= now - REFRESH_RETRY_MS) await this.grants.revoke(known.oauthGrantId)
    throw invalidGrant('The refresh token was already used')
  }

  /** RFC 7009: ends the grant behind either token, and says nothing about any other text. */
  async revoke(params: Record<string, unknown>): Promise<void> {
    const token = text(params.token)
    const known = token === undefined ? null : await this.#find(token)
    if (known === null) return
    const clientId = text(params.client_id)
    if (clientId !== undefined && clientId !== known.oauthGrant.oauthClient.clientId) return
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
  async #issue(grantId: number, trx: TransactionClientContract): Promise<TokenResponse> {
    const isLive = await trx
      .from('oauth_grants')
      .where('id', grantId)
      .whereNull('revoked_at')
      .select('id')
      .first()
    if (!isLive) throw invalidGrant('The connection was revoked')
    const now = this.clock.now().getTime()
    const secrets = { access: newSecret('access'), refresh: newSecret('refresh') }
    for (const kind of ['access', 'refresh'] as const) {
      await OauthToken.create(
        {
          oauthGrantId: grantId,
          kind,
          tokenHash: hashSecret(secrets[kind]),
          expiresAt: now + OAUTH_LIFETIMES[kind],
          createdAt: now,
        },
        { client: trx }
      )
    }
    return {
      access_token: secrets.access,
      token_type: 'Bearer',
      expires_in: OAUTH_LIFETIMES.access / 1000,
      refresh_token: secrets.refresh,
      scope: SCOPE,
    }
  }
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
