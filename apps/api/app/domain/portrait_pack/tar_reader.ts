import { refusedEntry, refusedPack } from '#domain/portrait_pack/pack_refusal'
import { isZeroBlock, readTarHeader, TAR_BLOCK_BYTES } from '#domain/portrait_pack/tar_header'
import type { TarHeader } from '#domain/portrait_pack/tar_header'

export interface TarFile {
  /** Position in the archive, from 1. */
  number: number
  name: string
  bytes: Uint8Array
}

/**
 * Reads the regular files of a ustar archive that arrives in parts of any size,
 * keeping one file in memory at a time. Anything else in it is a refusal.
 */
export class TarReader {
  readonly #maxFileBytes: number
  #number = 0
  /** The entry whose content is being read; `null` when a header comes next. */
  #entry: TarHeader | null = null
  #block = new Uint8Array(TAR_BLOCK_BYTES)
  #filled = 0
  #closingBlocks = 0

  constructor(maxFileBytes: number) {
    this.#maxFileBytes = maxFileBytes
  }

  /** The files that `chunk` completes. */
  *read(chunk: Uint8Array): Generator<TarFile> {
    let at = 0
    while (at < chunk.length) {
      const part = chunk.subarray(at, at + this.#block.length - this.#filled)
      this.#block.set(part, this.#filled)
      this.#filled += part.length
      at += part.length
      if (this.#filled < this.#block.length) return
      const file = this.#entry === null ? this.#header() : this.#content(this.#entry)
      if (file !== null) yield file
    }
  }

  /** Call it after the last chunk: an archive ends with two blocks of zeros. */
  end(): void {
    if (this.#closingBlocks < 2 || this.#filled > 0) {
      throw refusedPack('the file is cut short: it lacks the end of the archive')
    }
  }

  /** A whole header block. Gives the file at once when it is empty. */
  #header(): TarFile | null {
    const block = this.#block
    this.#expect(TAR_BLOCK_BYTES)
    if (isZeroBlock(block)) {
      this.#closingBlocks++
      return null
    }
    if (this.#closingBlocks > 0)
      throw refusedPack('there is something after the end of the archive')

    const entry = readTarHeader(block, ++this.#number)
    if (entry.size > this.#maxFileBytes) {
      throw refusedEntry(this.#number, `it is larger than ${this.#maxFileBytes} bytes`)
    }
    if (entry.size === 0) return { number: this.#number, name: entry.name, bytes: new Uint8Array() }
    this.#entry = entry
    this.#expect(Math.ceil(entry.size / TAR_BLOCK_BYTES) * TAR_BLOCK_BYTES)
    return null
  }

  #content({ name, size }: TarHeader): TarFile {
    const bytes = this.#block.subarray(0, size)
    this.#entry = null
    this.#expect(TAR_BLOCK_BYTES)
    return { number: this.#number, name, bytes }
  }

  /** A new block each time: the last one belongs to whoever got the file. */
  #expect(length: number): void {
    this.#block = new Uint8Array(length)
    this.#filled = 0
  }
}
