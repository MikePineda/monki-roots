import { chmod, mkdir, readdir, readFile, rm, stat, utimes, writeFile } from 'node:fs/promises'
import { dirname, join, relative } from 'node:path'
import { promisify } from 'node:util'
import { brotliCompress, constants, gzip } from 'node:zlib'
import { isWorthCompressing, STATIC_ENCODINGS } from '#domain/static_compression'
import type { StaticEncoding } from '#domain/static_compression'

/**
 * Next to `public/`, never inside it, so the copies have no address. It has one
 * folder per encoding, each with the files under their own names.
 */
export const COMPRESSED_FOLDER = 'public-compressed'

const brotli = promisify(brotliCompress)
const deflate = promisify(gzip)

/** The slowest settings: this runs once per image. */
const COMPRESS: Record<StaticEncoding, (bytes: Buffer) => Promise<Buffer>> = {
  br: (bytes) =>
    brotli(bytes, {
      params: {
        [constants.BROTLI_PARAM_QUALITY]: constants.BROTLI_MAX_QUALITY,
        [constants.BROTLI_PARAM_MODE]: constants.BROTLI_MODE_TEXT,
        [constants.BROTLI_PARAM_SIZE_HINT]: bytes.length,
      },
    }),
  gzip: (bytes) => deflate(bytes, { level: constants.Z_BEST_COMPRESSION }),
}

/** Writes `target` anew from the files of `source`. Returns how many files have copies. */
export async function compressStaticFiles(source: string, target: string): Promise<number> {
  await rm(target, { recursive: true, force: true })
  const entries = await readdir(source, { recursive: true, withFileTypes: true })
  let count = 0
  for (const entry of entries) {
    if (!entry.isFile()) continue
    const file = join(entry.parentPath, entry.name)
    const { size, mode, mtime } = await stat(file)
    if (!isWorthCompressing(file, size)) continue
    const bytes = await readFile(file)
    for (const encoding of STATIC_ENCODINGS) {
      const copy = join(target, encoding, relative(source, file))
      await makeReadableFolder(dirname(copy))
      await writeFile(copy, await COMPRESS[encoding](bytes))
      // Whoever may read the file may read its copy, also under ace's umask,
      // and `Last-Modified` does not depend on the encoding.
      await chmod(copy, mode)
      await utimes(copy, mtime, mtime)
    }
    count++
  }
  return count
}

/** `mkdir` applies the umask to its mode; the image is built and run by two users. */
async function makeReadableFolder(folder: string): Promise<void> {
  const first = await mkdir(folder, { recursive: true })
  if (first === undefined) return
  for (let made = folder; made.length >= first.length; made = dirname(made)) {
    await chmod(made, 0o755)
  }
}
