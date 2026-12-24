import { createHash, randomBytes } from 'node:crypto'
import type { ApiClient, ApiRequest, ApiResponse } from '@japa/api-client'
import app from '@adonisjs/core/services/app'
import { Client } from '@modelcontextprotocol/client'
import { InMemoryTransport } from '@modelcontextprotocol/server'
import type { LivingPolicy, TreeData } from '@monkiroots/shared'
import { FACTORY_PASSPHRASE } from '#database/factories/tree_factory'
import { ExploredTree } from '#domain/tree_questions/explored_tree'
import { PersonRows } from '#domain/tree_questions/person_row'
import type Tree from '#models/tree'
import type { OpenTree } from '#mcp/open_tree'
import { createMcpServer } from '#mcp/server_factory'
import type { McpLogger } from '#mcp/tool'
import { ToolSlots } from '#mcp/tool_slots'
import { TreeOpener } from '#mcp/tree_opener'
import env from '#start/env'
import { unlockCookieFor } from '#tests/support/raw_http'

export const ORIGIN = env.get('APP_URL')!
export const RESOURCE = `${ORIGIN}/mcp`
export const RESOURCE_METADATA = `${ORIGIN}/.well-known/oauth-protected-resource/mcp`
export const KNOWN_CALLBACK = 'https://claude.ai/api/mcp/auth_callback'
export const LOCAL_CALLBACK = 'http://127.0.0.1:4711/callback'

/** Sends it, and it has to be answered with this status. */
export async function answers(request: ApiRequest, status: number) {
  const response = await request
  response.assertStatus(status)
  return response
}

/** A verifier of PKCE and its S256 challenge. */
export function pkcePair() {
  const verifier = randomBytes(32).toString('base64url')
  return { verifier, challenge: createHash('sha256').update(verifier).digest('base64url') }
}

export async function registerClient(
  client: ApiClient,
  body: Record<string, unknown> = {}
): Promise<string> {
  const response = await client.post('/api/oauth/register').json({
    ...{ client_name: 'Quimbo chat', redirect_uris: [KNOWN_CALLBACK] },
    ...body,
  })
  response.assertStatus(201)
  return response.body().client_id
}

/** `GET /api/oauth/authorize`, without following it. `null` leaves a parameter out. */
export function authorize(client: ApiClient, params: Record<string, string | null>) {
  const query = {
    ...{ response_type: 'code', redirect_uri: KNOWN_CALLBACK, state: 'fizz' },
    ...{ code_challenge: pkcePair().challenge, code_challenge_method: 'S256', resource: RESOURCE },
    ...params,
  }
  const sent = Object.entries(query).filter((entry): entry is [string, string] => entry[1] !== null)
  return client.get(`/api/oauth/authorize?${new URLSearchParams(sent)}`).redirects(0)
}

/** The cookie of the browser that asked each question. */
const browsers = new Map<string, string>()

/** The id of a parked question. `browserCookie` gives the cookie that came with it. */
export function parkedIn(response: ApiResponse): string {
  const target = new URL(response.header('location')!)
  if (target.pathname !== '/connect') throw new Error(`Not parked: ${target}`)
  const requestId = target.searchParams.get('request')!
  const [cookie] = [response.header('set-cookie') ?? []].flat()
  browsers.set(requestId, String(cookie).split(';')[0])
  return requestId
}

/** The `Cookie` header of the browser of a question, which may have unlocked trees too. */
export function browserCookie(requestId: string, ...unlocked: Tree[]): string {
  const cookies = [browsers.get(requestId) ?? '']
  if (unlocked.length > 0) cookies.push(unlockCookieFor(...unlocked))
  return cookies.filter((cookie) => cookie !== '').join('; ')
}

/** Asks for access and returns the id that the consent page gets. */
export async function park(
  client: ApiClient,
  params: Record<string, string | null>
): Promise<string> {
  const response = await authorize(client, params)
  response.assertStatus(302)
  return parkedIn(response)
}

export function decide(
  client: ApiClient,
  requestId: string,
  decision: 'approve' | 'deny',
  body: Record<string, unknown> = {},
  unlocked: Tree[] = []
) {
  return client
    .post(`/api/v1/oauth/requests/${requestId}/${decision}`)
    .header('cookie', browserCookie(requestId, ...unlocked))
    .json(body)
}

export function tokenRequest(client: ApiClient, form: Record<string, string>) {
  return client.post('/api/oauth/token').form(form)
}

export interface Connection {
  clientId: string
  requestId: string
  code: string
  verifier: string
  accessToken: string
  refreshToken: string
}

/** Everything up to the code: registered, asked and approved with the passphrase. */
export async function approved(client: ApiClient, tree: Tree, redirectUri = KNOWN_CALLBACK) {
  const clientId = await registerClient(client, { redirect_uris: [redirectUri] })
  const { verifier, challenge } = pkcePair()
  const requestId = await park(client, {
    ...{ client_id: clientId, redirect_uri: redirectUri, code_challenge: challenge },
  })
  const response = await decide(client, requestId, 'approve', {
    ...{ tree: tree.slug, passphrase: FACTORY_PASSPHRASE },
  })
  response.assertStatus(200)
  const code = new URL(response.body().redirectUrl).searchParams.get('code')!
  return { clientId, requestId, code, verifier }
}

/** An assistant with its tokens. */
export async function connect(
  client: ApiClient,
  tree: Tree,
  redirectUri = KNOWN_CALLBACK
): Promise<Connection> {
  const asked = await approved(client, tree, redirectUri)
  const response = await exchange(client, asked)
  response.assertStatus(200)
  const { access_token: accessToken, refresh_token: refreshToken } = response.body()
  return { ...asked, accessToken, refreshToken }
}

export function exchange(
  client: ApiClient,
  { clientId, code, verifier }: Pick<Connection, 'clientId' | 'code' | 'verifier'>,
  changes: Record<string, string> = {}
) {
  return tokenRequest(client, {
    ...{ grant_type: 'authorization_code', client_id: clientId, code, code_verifier: verifier },
    ...changes,
  })
}

export function refresh(
  client: ApiClient,
  { clientId, refreshToken }: Pick<Connection, 'clientId' | 'refreshToken'>,
  changes: Record<string, string> = {}
) {
  return tokenRequest(client, {
    ...{ grant_type: 'refresh_token', client_id: clientId, refresh_token: refreshToken },
    ...changes,
  })
}

/** One JSON-RPC message, as a client that keeps no session sends it. */
export function mcpPost(client: ApiClient, token: string | null, body: unknown = toolsList) {
  const request = client
    .post('/mcp')
    .header('accept', 'application/json, text/event-stream')
    .header('mcp-protocol-version', '2025-06-18')
    .json(body as object)
  return token === null ? request : request.header('authorization', `Bearer ${token}`)
}

export const toolsList = { jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }
export const toolCall = (name: string, args: Record<string, unknown> = {}) => ({
  ...{ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name, arguments: args } },
})

export const SILENT: McpLogger = { info() {}, error() {} }

/** A real client joined in memory to the server that an open tree gets. */
export async function askTree(open: () => Promise<OpenTree>, logger: McpLogger = SILENT) {
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair()
  const server = createMcpServer({ grantId: 7, open }, { logger, slots: new ToolSlots() })
  await server.connect(serverSide)
  const client = new Client({ name: 'japa', version: '1.0.0' })
  await client.connect(clientSide)

  const call = async (name: string, args: Record<string, unknown> = {}) => {
    const result = await client.callTool({ name, arguments: args })
    const [block] = result.content
    return {
      isError: result.isError === true,
      text: block?.type === 'text' ? block.text : '',
      data: result.structuredContent as any,
    }
  }
  return {
    client,
    call,
    /** What a call that has to work answers. */
    async ask(name: string, args: Record<string, unknown> = {}) {
      const { isError, text, data } = await call(name, args)
      if (isError) throw new Error(`${name}: ${text}`)
      return data
    },
    async close() {
      await client.close()
      await server.close()
    },
  }
}

/** The same over what the app serves of a tree in the database. */
export async function askServedTree(tree: Tree, logger?: McpLogger) {
  const opener = await app.container.make(TreeOpener)
  return askTree(() => opener.open(tree), logger)
}

/** What the app would serve of a tree made by hand, without a database. */
export function openTreeOf(data: TreeData, livingPolicy: LivingPolicy = 'full'): OpenTree {
  const explored = new ExploredTree(data, 1500)
  return {
    ...{ name: data.name, slug: 'fizz', explored, rows: new PersonRows(explored, 'fizz') },
    snapshot: { version: 1, livingPolicy, madeAt: '2026-12-24T00:00:00.000Z' },
    portraits: async () => new Set(),
  }
}
