import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import logger from '@adonisjs/core/services/logger'
import {
  bearerAuthChallengeResponse,
  createMcpHandler,
  OAuthError,
  OAuthErrorCode,
  isLegacyRequest,
  verifyBearerToken,
  WebStandardStreamableHTTPServerTransport,
} from '@modelcontextprotocol/server'
import type { AuthInfo } from '@modelcontextprotocol/server'
import { RateLimiter } from '#domain/rate_limiter'
import { TreeApiError } from '#exceptions/tree_api_error'
import { isBatch, sendWebResponse, toWebRequest } from '#mcp/http/web_bridge'
import { judgeMessage } from '#mcp/http/served_methods'
import { AnswerTimeLimit } from '#mcp/http/answer_time_limit'
import type { OpenTree } from '#mcp/open_tree'
import { ToolError } from '#mcp/tool_error'
import { createMcpServer } from '#mcp/server_factory'
import type { ToolCaller, ToolServices } from '#mcp/tool'
import { ToolSlots } from '#mcp/tool_slots'
import { TreeOpener } from '#mcp/tree_opener'
import { GrantRefused, GrantRegistry } from '#services/oauth/grant_registry'
import { SCOPE } from '#domain/oauth/limits'
import { oauthUrls } from '#services/oauth/oauth_urls'
import { TokenService } from '#services/oauth/token_service'
import type { AuthenticatedAccess } from '#services/oauth/token_service'

/** Calls per minute of one connection. */
export const CALLS_PER_MINUTE_PER_GRANT = 120

const REQUIRED_SCOPES = [SCOPE]

/** Who is behind each verified request, by the object the SDK hands on to the factory. */
const callers = new WeakMap<AuthInfo, { caller: ToolCaller; services: ToolServices }>()

/** There are no sessions to go on with or to end. */
const methodNotAllowed = () =>
  Response.json(
    { jsonrpc: '2.0', error: { code: -32000, message: 'Method not allowed.' }, id: null },
    { status: 405, headers: { allow: 'POST' } }
  )

const tookTooLong = () =>
  Response.json(
    { jsonrpc: '2.0', error: { code: -32603, message: 'It took too long. Try again.' }, id: null },
    { status: 504 }
  )

function serverFor(authInfo: AuthInfo | undefined) {
  const known = authInfo && callers.get(authInfo)
  if (!known) throw new Error('An MCP request without a verified connection')
  return createMcpServer(known.caller, known.services)
}

/** Clients of the protocol of 2026 and later. It makes a new server for each request. */
const handler = createMcpHandler(({ authInfo }) => serverFor(authInfo), {
  legacy: 'reject',
  responseMode: 'json',
  // They hold a request open, and there is nothing to announce.
  maxSubscriptions: 0,
  // Its kind only: the message may quote what was sent.
  onerror: ({ name }) => logger.debug({ mcp: { error: name } }, 'mcp request refused by the SDK'),
})

/**
 * Clients of the versions before, also with a new server for each request. The
 * handler above would answer them with a stream of events; this is plain JSON.
 */
async function serveLegacy(request: Request, authInfo: AuthInfo): Promise<Response> {
  const server = serverFor(authInfo)
  const transport = new WebStandardStreamableHTTPServerTransport({ enableJsonResponse: true })
  await server.connect(transport)
  try {
    const response = await transport.handleRequest(request, { authInfo })
    // Read before closing: the answer ends with the server.
    const body = await response.text()
    return new Response(body === '' ? null : body, response)
  } finally {
    await server.close()
  }
}

/**
 * The door of `/mcp`. The SDK checks nobody, so everything is checked here, in order:
 *
 * 1. An `Origin`, when there is one, is that of the app: no other page may call.
 * 2. Only an access token opens it. The grant behind it is looked at again on every
 *    call: not revoked, the same passphrase, and a tree that takes assistants.
 * 3. One message per request: a batch of a hundred calls would count as one.
 * 4. A limit of calls per connection.
 * 5. Only the methods it serves (`judgeMessage`), and never longer than `AnswerTimeLimit`.
 */
@inject()
export class McpDoor {
  constructor(
    private readonly grants: GrantRegistry,
    private readonly limiter: RateLimiter,
    private readonly opener: TreeOpener,
    private readonly slots: ToolSlots,
    private readonly timeLimit: AnswerTimeLimit,
    private readonly tokens: TokenService
  ) {}

  async serve(ctx: HttpContext): Promise<void> {
    const { origin } = oauthUrls()
    const sentOrigin = ctx.request.header('origin')
    if (sentOrigin !== undefined && sentOrigin !== origin) {
      throw new TreeApiError('E_CROSS_SITE_REQUEST')
    }

    const verified = await this.#verify(ctx)
    if (verified instanceof Response) return sendWebResponse(ctx, verified)
    const { authInfo, access } = verified

    if (isBatch(ctx)) {
      const message = 'Batches are not supported: send one message per request'
      ctx.response.status(400)
      return ctx.response.send({ jsonrpc: '2.0', error: { code: -32600, message }, id: null })
    }

    const wait = this.limiter.take(`grant ${access.grantId}`, CALLS_PER_MINUTE_PER_GRANT)
    if (wait !== null) {
      ctx.response.header('Retry-After', wait)
      throw new TreeApiError('E_TOO_MANY_REQUESTS')
    }

    if (ctx.request.method() !== 'POST') return sendWebResponse(ctx, methodNotAllowed())
    const verdict = judgeMessage(ctx.request.raw() ?? '')
    if (verdict.kind === 'ignore') return ctx.response.status(202).send('')
    if (verdict.kind === 'refuse') {
      const { status, id, error } = verdict
      return ctx.response.status(status).send({ jsonrpc: '2.0', error, id })
    }

    // Whoever hangs up, or waited too long, does not get an answer worked out.
    const ended = new AbortController()
    const nodeResponse = ctx.response.response
    nodeResponse.once('close', () => {
      if (!nodeResponse.writableFinished) ended.abort()
    })
    callers.set(authInfo, {
      caller: { grantId: access.grantId, open: () => this.#openNow(access.grantId) },
      services: { logger, slots: this.slots, signal: ended.signal },
    })
    const request = toWebRequest(ctx, origin, ended.signal)
    const work = isLegacyRequest(request).then((isLegacy) =>
      isLegacy ? serveLegacy(request, authInfo) : handler.fetch(request, { authInfo })
    )
    const response = await this.timeLimit.whole(work, () => ended.abort())
    return sendWebResponse(ctx, response ?? tookTooLong())
  }

  /** Runs once the call has its slot: the tree and the grant may have changed while it waited. */
  async #openNow(grantId: number): Promise<OpenTree> {
    try {
      return await this.opener.open(await this.grants.treeNow(grantId))
    } catch (error) {
      if (!(error instanceof GrantRefused)) throw error
      throw new ToolError('ended', 'This connection has ended. The person has to connect again.')
    }
  }

  /** The connection behind the token, or the answer that says how to get one (RFC 9728). */
  async #verify(
    ctx: HttpContext
  ): Promise<{ authInfo: AuthInfo; access: AuthenticatedAccess } | Response> {
    const { resource, resourceMetadata: resourceMetadataUrl } = oauthUrls()
    const expected = { requiredScopes: REQUIRED_SCOPES, resourceMetadataUrl }
    let access: AuthenticatedAccess | undefined
    try {
      const authInfo = await verifyBearerToken(ctx.request.header('authorization'), {
        ...expected,
        expectedResource: new URL(resource),
        verifier: {
          verifyAccessToken: async (token) => {
            access = await this.#authenticate(token)
            return {
              ...{ token, clientId: access.clientId, scopes: REQUIRED_SCOPES },
              expiresAt: Math.floor(access.expiresAt / 1000),
              resource: new URL(resource),
            }
          },
        },
      })
      return { authInfo, access: access! }
    } catch (error) {
      if (!(error instanceof OAuthError)) {
        ctx.logger.error({ err: error }, 'mcp could not check an access token')
      }
      return bearerAuthChallengeResponse(error, expected)
    }
  }

  async #authenticate(token: string): Promise<AuthenticatedAccess> {
    try {
      return await this.tokens.authenticate(token)
    } catch (error) {
      if (!(error instanceof GrantRefused)) throw error
      throw new OAuthError(OAuthErrorCode.InvalidToken, error.message)
    }
  }
}
