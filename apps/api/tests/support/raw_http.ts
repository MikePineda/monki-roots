import { request } from 'node:http'
import type { IncomingHttpHeaders } from 'node:http'
import encryption from '@adonisjs/core/services/encryption'
import { CookieSerializer } from '@adonisjs/core/http'
import type Tree from '#models/tree'
import { UNLOCK_COOKIE } from '#services/unlock_cookie'
import env from '#start/env'

export interface RawResponse {
  status: number
  headers: IncomingHttpHeaders
  body: Buffer
}

/** A request whose answer is not decompressed: what is really on the wire. */
export function rawGet(path: string, headers: Record<string, string> = {}): Promise<RawResponse> {
  return new Promise((resolve, reject) => {
    request({ host: env.get('HOST'), port: env.get('PORT'), path, headers }, (response) => {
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

/** The `Cookie` header of a browser that unlocked these trees. */
export function unlockCookieFor(...trees: Tree[]): string {
  const keys = trees.map(({ id, passphraseVersion }) => ({ treeId: id, passphraseVersion }))
  const cookie = new CookieSerializer(encryption.use()).encrypt(UNLOCK_COOKIE, keys)
  return cookie!.split(';')[0]
}
