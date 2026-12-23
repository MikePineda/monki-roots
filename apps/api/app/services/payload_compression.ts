import { createHash } from 'node:crypto'
import { promisify } from 'node:util'
import { brotliCompress, brotliDecompress, constants } from 'node:zlib'
import { parseJsonBytes } from '#domain/tree_import/parse_json_bytes'

const compress = promisify(brotliCompress)
const decompress = promisify(brotliDecompress)

/** Close to the best size, at a fraction of the time that 10 and 11 take. */
const QUALITY = 9

export interface CompressedPayload {
  bytes: Buffer
  /** Of the compressed bytes. */
  sha256: string
  rawBytes: number
}

export async function compressJson(value: unknown): Promise<CompressedPayload> {
  const raw = Buffer.from(JSON.stringify(value))
  const bytes = await compress(raw, {
    params: {
      [constants.BROTLI_PARAM_QUALITY]: QUALITY,
      [constants.BROTLI_PARAM_MODE]: constants.BROTLI_MODE_TEXT,
      [constants.BROTLI_PARAM_SIZE_HINT]: raw.length,
    },
  })
  return { bytes, sha256: sha256Of(bytes), rawBytes: raw.length }
}

/** For payloads this server stored itself: there is no size limit. */
export function decompressPayload(bytes: Buffer): Promise<Buffer> {
  return decompress(bytes)
}

export async function decompressJson(bytes: Buffer): Promise<unknown> {
  return parseJsonBytes(await decompress(bytes))
}

export function sha256Of(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex')
}
