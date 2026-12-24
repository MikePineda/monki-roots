import { randomBytes } from 'node:crypto'
import { inject } from '@adonisjs/core'
import db from '@adonisjs/lucid/services/db'
import OauthClient from '#models/oauth_client'
import { redirectUriProblem } from '#domain/oauth/redirect_uri'
import { Clock } from '#services/clock'
import {
  MAX_REDIRECT_URIS,
  MAX_REDIRECT_URIS_BYTES,
  MAX_UNGRANTED_CLIENTS,
  SCOPE,
} from '#domain/oauth/limits'
import { liveQuestions } from '#services/oauth/live_questions'
import { OAuthProtocolError } from '#services/oauth/oauth_protocol_error'

const CLIENT_NAME_MAX = 200
const GRANT_TYPES = ['authorization_code', 'refresh_token']
const RESPONSE_TYPES = ['code']

/** The answer of RFC 7591 §3.2.1. */
export interface RegistrationResponse {
  client_id: string
  client_id_issued_at: number
  client_name?: string
  redirect_uris: string[]
  grant_types: string[]
  response_types: string[]
  token_endpoint_auth_method: 'none'
  scope: string
}

/** Dynamic registration (RFC 7591) of public clients only: none has a secret. */
@inject()
export class ClientRegistry {
  constructor(private readonly clock: Clock) {}

  async register(body: Record<string, unknown>): Promise<RegistrationResponse> {
    const redirectUris = checkedRedirectUris(body.redirect_uris)
    const method = body.token_endpoint_auth_method ?? 'none'
    if (method !== 'none') {
      throw invalidMetadata('Only public clients: token_endpoint_auth_method must be none')
    }
    requireOnly(body.grant_types, GRANT_TYPES, 'grant_types')
    requireOnly(body.response_types, RESPONSE_TYPES, 'response_types')
    const clientName = checkedName(body.client_name)

    const now = this.clock.now().getTime()
    const { clientId } = await OauthClient.create({
      clientId: `mr_client_${randomBytes(18).toString('base64url')}`,
      clientName,
      redirectUris,
      lastGrantedAt: null,
      createdAt: now,
    })
    await deleteOldestUngranted(now)
    return {
      client_id: clientId,
      client_id_issued_at: Math.floor(now / 1000),
      ...(clientName !== null && { client_name: clientName }),
      redirect_uris: redirectUris,
      grant_types: GRANT_TYPES,
      response_types: RESPONSE_TYPES,
      token_endpoint_auth_method: 'none',
      scope: SCOPE,
    }
  }
}

function checkedRedirectUris(value: unknown): string[] {
  if (!isTextList(value) || value.length === 0) {
    throw invalidRedirect('redirect_uris must list at least one URI')
  }
  if (
    value.length > MAX_REDIRECT_URIS ||
    Buffer.byteLength(JSON.stringify(value)) > MAX_REDIRECT_URIS_BYTES
  ) {
    throw invalidRedirect('Too many or too long redirect_uris')
  }
  for (const uri of value) {
    const problem = redirectUriProblem(uri)
    if (problem !== null) {
      throw invalidRedirect(
        `Redirect URI refused (${problem}): use https, or http on a loopback host, without fragment or userinfo`
      )
    }
  }
  return value
}

function requireOnly(value: unknown, allowed: readonly string[], field: string): void {
  if (value === undefined || value === null) return
  if (!isTextList(value) || value.some((item) => !allowed.includes(item))) {
    throw invalidMetadata(`${field} may only contain ${allowed.join(' and ')}`)
  }
}

function checkedName(value: unknown): string | null {
  if (value === undefined || value === null) return null
  if (typeof value !== 'string') throw invalidMetadata('client_name must be a string')
  return value.trim().slice(0, CLIENT_NAME_MAX) || null
}

function isTextList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string')
}

/** What bounds the rows that anybody can make: the limit per address has to be generous. */
async function deleteOldestUngranted(now: number): Promise<void> {
  await db
    .from('oauth_clients')
    .whereIn('id', (query) =>
      query
        .from('oauth_clients')
        .select('id')
        .whereNull('last_granted_at')
        // Somebody is reading its question on the consent page.
        .whereNotExists((questions) => liveQuestions(questions, now))
        .orderBy('id', 'desc')
        // SQLite takes no offset without a limit.
        .limit(-1)
        .offset(MAX_UNGRANTED_CLIENTS)
    )
    .delete()
}

const invalidRedirect = (description: string) =>
  new OAuthProtocolError('invalid_redirect_uri', description)
const invalidMetadata = (description: string) =>
  new OAuthProtocolError('invalid_client_metadata', description)
