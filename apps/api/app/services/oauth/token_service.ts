import { inject } from '@adonisjs/core'
import db from '@adonisjs/lucid/services/db'
import type { TransactionClientContract } from '@adonisjs/lucid/types/database'
import OauthAuthorizationRequest from '#models/oauth_authorization_request'
import OauthClient from '#models/oauth_client'
import OauthGrant from '#models/oauth_grant'
import OauthToken from '#models/oauth_token'
import OauthUsedRefreshToken from '#models/oauth_used_refresh_token'
import type Tree from '#models/tree'
import { affectedRows } from '#services/oauth/affected_rows'
import { isCodeVerifier, pkceS256Matches } from '#domain/oauth/pkce'
import { sameResource } from '#domain/oauth/resource'
import {
  hashSecret,
  newSalt,
  newSecret,
  successorSecret,
  SECRET_PREFIXES,
} from '#domain/oauth/secrets'
import { Clock } from '#services/clock'
import { GrantRefused, GrantRegistry } from '#services/oauth/grant_registry'
import {
  HOUR,
  MAX_REFRESHES_PER_GRANT,
  MAX_REFRESHES_PER_HOUR,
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
 * chain of tokens. A used refresh token is known as long as its grant lives, so its
 * replay ends the grant whenever it comes: a grant that refreshes too much is ended,
 * and never forgets one.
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
    const unused = await this.#find(refreshToken, 'refresh')
    const known = unused ?? (await this.#findUsed(refreshToken))
    if (known === null) throw invalidGrant('The refresh token is invalid')
    if (clientId !== known.oauthGrant.oauthClient.clientId) {
      throw invalidGrant('The refresh token belongs to another client')
    }
    requireResource(params.resource)
    if (unused === null) return this.#repeat(refreshToken)

    if (unused.expiresAt <= this.clock.now().getTime()) {
      throw invalidGrant('The refresh token expired')
    }
    await this.#requireOpen(unused.oauthGrantId)
    const issued = await db.transaction((trx) => this.#rotate(refreshToken, unused, trx))
    if (issued === 'spent') return this.#repeat(refreshToken)
    if (issued === 'too many') {
      throw invalidGrant('The connection refreshed too many times')
    }
    return issued
  }

  /** The new pair, or `spent` when another request used the token first. */
  async #rotate(
    refreshToken: string,
    { id, tokenHash, oauthGrantId }: OauthToken,
    trx: TransactionClientContract
  ): Promise<TokenResponse | 'spent' | 'too many'> {
    const now = this.clock.now().getTime()
    const spent = affectedRows(await trx.from('oauth_tokens').where('id', id).delete())
    if (spent !== 1) return 'spent'
    const used = () => trx.from('oauth_used_refresh_tokens').where('oauth_grant_id', oauthGrantId)
    const [{ total, lately }] = await used().select(
      trx.raw('count(*) as total'),
      trx.raw('count(case when used_at > ? then 1 end) as lately', [now - HOUR])
    )
    if (total >= MAX_REFRESHES_PER_GRANT || lately >= MAX_REFRESHES_PER_HOUR) {
      // Here and not after: the token is gone, so a replay would no longer end the grant.
      await this.grants.revoke(oauthGrantId, trx)
      return 'too many'
    }
    // Whoever refreshes with a pair had it, so the one before cannot be asked again.
    await used().whereNotNull('salt').update({ salt: null })
    const salt = newSalt()
    await trx
      .table('oauth_used_refresh_tokens')
      .insert({ token_hash: tokenHash, oauth_grant_id: oauthGrantId, used_at: now, salt })
    return this.#issue(oauthGrantId, successorsOf(refreshToken, salt), trx)
  }

  /** A refresh token that was used before: the pair it gave, for a retry, or the end of the grant. */
  async #repeat(refreshToken: string): Promise<TokenResponse> {
    const used = await this.#findUsed(refreshToken)
    // It went with its grant a moment ago.
    if (used === null) throw invalidGrant('The refresh token is invalid')
    const now = this.clock.now().getTime()
    if (used.salt !== null && used.usedAt > now - REFRESH_RETRY_MS) {
      const given = successorsOf(refreshToken, used.salt)
      // Nothing is found when `APP_KEY` changed in between.
      const access = await this.#find(given.access, 'access')
      if (access !== null) {
        await this.#requireOpen(used.oauthGrantId)
        return tokenResponse(given, access.expiresAt - now)
      }
    }
    await this.grants.revoke(used.oauthGrantId)
    throw invalidGrant('The refresh token was already used')
  }

  /** RFC 7009: ends the grant behind either token of a client, and says nothing about any other text. */
  async revoke(params: Record<string, unknown>): Promise<void> {
    const token = required(params, 'token')
    const clientId = required(params, 'client_id')
    const known = (await this.#find(token)) ?? (await this.#findUsed(token))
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
      await this.pruner.forgetSalts()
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

  #findUsed(refreshToken: string): Promise<OauthUsedRefreshToken | null> {
    return OauthUsedRefreshToken.query()
      .where('token_hash', hashSecret(refreshToken))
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
    return tokenResponse(secrets, endOf('access') - now)
  }
}

type TokenPair = Record<'access' | 'refresh', string>

const newPair = (): TokenPair => ({ access: newSecret('access'), refresh: newSecret('refresh') })

/** What a used refresh token gives, the same however often it is asked. */
function successorsOf(refreshToken: string, salt: string): TokenPair {
  const secrets = { key: env.get('APP_KEY').release(), salt }
  return {
    access: successorSecret('access', refreshToken, secrets),
    refresh: successorSecret('refresh', refreshToken, secrets),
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
