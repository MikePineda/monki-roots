import { once } from 'node:events'
import { request } from 'node:http'
import type { IncomingHttpHeaders } from 'node:http'
import { connect } from 'node:net'
import encryption from '@adonisjs/core/services/encryption'
import { CookieClient, CookieSerializer } from '@adonisjs/core/http'
import type Tree from '#models/tree'
import { cookieEntries } from '#domain/unlocked_trees'
import type { UnlockedTree } from '#domain/unlocked_trees'
import { UNLOCK_COOKIE } from '#services/unlock_cookie'
import env from '#start/env'

export interface RawResponse {
  status: number
  headers: IncomingHttpHeaders
  body: Buffer
}

/** A request whose answer is not decompressed: what is really on the wire. */
export function rawGet(
  path: string,
  headers: Record<string, string> = {},
  method = 'GET'
): Promise<RawResponse> {
  return new Promise((resolve, reject) => {
    const target = { host: env.get('HOST'), port: env.get('PORT'), path, headers, method }
    request(target, (response) => {
      const chunks: Buffer[] = []
      response.on('data', (chunk: Buffer) => chunks.push(chunk))
      response.on('error', reject)
      response.on('end', () => {
        const { statusCode = 0, headers: received } = response
        resolve({ status: statusCode, headers: received, body: Buffer.concat(chunks) })
      })
    })
      .on('error', reject)
      .end()
  })
}

/** Sends bytes no HTTP client would and returns the whole answer as text. */
export async function rawSocket(message: string): Promise<string> {
  const socket = connect(env.get('PORT'), env.get('HOST'))
  let answer = ''
  socket.on('data', (chunk) => (answer += chunk.toString()))
  // The server may close while the message is still being written.
  socket.on('error', () => {})
  socket.write(message)
  await once(socket, 'close')
  return answer
}

/** The value of the unlock cookie, as the server writes it. */
export function encryptUnlocked(keys: UnlockedTree[]): string {
  return encryptCookieEntries(cookieEntries(keys))
}

/** The same for entries that no version writes: what a reader has to refuse. */
export function encryptCookieEntries(entries: unknown[]): string {
  const value = new CookieSerializer(encryption.use()).encrypt(UNLOCK_COOKIE, entries)
  if (value === null) throw new Error('nothing to encrypt')
  return value
}

/** What the server wrote into the unlock cookie of a `Cookie` header or a `Set-Cookie`. */
export function decryptUnlocked(cookie: string): unknown {
  const [, value] = cookie.split(';')[0].split(`${UNLOCK_COOKIE}=`)
  return new CookieClient(encryption.use()).decrypt(UNLOCK_COOKIE, decodeURIComponent(value))
}

/** The `Cookie` header of a browser that unlocked these trees. */
export function unlockCookieFor(...trees: Tree[]): string {
  const keys = trees.map(({ id, passphraseGeneration }) => ({
    treeId: id,
    generation: passphraseGeneration,
    issuedAt: Date.now(),
  }))
  const cookie = encryptUnlocked(keys)
  return cookie!.split(';')[0]
}
