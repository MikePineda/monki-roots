import { Readable } from 'node:stream'
import { createGunzip } from 'node:zlib'
import { parseJsonBytes } from '#domain/tree_import/parse_json_bytes'
import { TreeOperationError } from '#domain/tree_operation_error'
import { sha256Of } from '#services/payload_compression'
import { FileTooLargeError, NotARegularFileError, readRegularFile } from '#services/regular_file'

const MEGABYTE = 1024 * 1024

export interface FileLimits {
  maxCompressedBytes: number
  maxBytes: number
}

export const DEFAULT_FILE_LIMITS: FileLimits = {
  maxCompressedBytes: 64 * MEGABYTE,
  maxBytes: 768 * MEGABYTE,
}

/** A `.json` or `.json.gz` file. Its content decides which, not its name. */
export class TreeSourceFile {
  readonly sha256: string
  readonly #bytes: Buffer
  readonly #limits: FileLimits

  private constructor(bytes: Buffer, limits: FileLimits) {
    this.sha256 = sha256Of(bytes)
    this.#bytes = bytes
    this.#limits = limits
  }

  static async read(path: string, limits = DEFAULT_FILE_LIMITS): Promise<TreeSourceFile> {
    let bytes: Buffer
    try {
      bytes = await readRegularFile(path, limits.maxBytes)
    } catch (error) {
      if (error instanceof FileTooLargeError) throw tooLarge()
      if (error instanceof NotARegularFileError) {
        throw new TreeOperationError('E_UNREADABLE_FILE', 'It is not a regular file')
      }
      throw new TreeOperationError('E_UNREADABLE_FILE', 'The file cannot be read')
    }
    const file = new TreeSourceFile(bytes, limits)
    if (file.#isGzip && bytes.length > limits.maxCompressedBytes) throw tooLarge()
    return file
  }

  async json(): Promise<unknown> {
    return parseJsonBytes(await this.content())
  }

  /** What it holds, decompressed. */
  async content(): Promise<Uint8Array> {
    return this.#isGzip ? this.#gunzip() : this.#bytes
  }

  get #isGzip(): boolean {
    return this.#bytes[0] === 0x1f && this.#bytes[1] === 0x8b
  }

  /** Stops at the limit instead of trusting the size the file claims. */
  async #gunzip(): Promise<Buffer> {
    const chunks: Buffer[] = []
    let length = 0
    try {
      // Leaving the loop destroys the stream.
      for await (const chunk of Readable.from([this.#bytes]).pipe(createGunzip())) {
        length += chunk.length
        if (length > this.#limits.maxBytes) throw tooLarge()
        chunks.push(chunk)
      }
    } catch (error) {
      if (error instanceof TreeOperationError) throw error
      throw new TreeOperationError('E_UNREADABLE_FILE', 'The compressed file is damaged')
    }
    return Buffer.concat(chunks, length)
  }
}

function tooLarge(): TreeOperationError {
  return new TreeOperationError('E_FILE_TOO_LARGE', 'The file is larger than the import limit')
}
