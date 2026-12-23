import { refusedEntry, refusedPack } from '#domain/portrait_pack/pack_refusal'
import { isPortraitPersonId } from '#domain/portrait_pack/portrait_person_id'
import { TarReader } from '#domain/portrait_pack/tar_reader'
import type { TarFile } from '#domain/portrait_pack/tar_reader'
import { readWebpHeader } from '#domain/portrait_pack/webp_header'
import type { WebpRefusal } from '#domain/portrait_pack/webp_header'

export interface PackLimits {
  maxPortraits: number
  maxPackBytes: number
  maxImageBytes: number
  /** Pixels of the longest side. */
  maxSide: number
}

export const DEFAULT_PACK_LIMITS: PackLimits = {
  maxPortraits: 20_000,
  maxPackBytes: 1_000_000_000,
  maxImageBytes: 300_000,
  maxSide: 1024,
}

export interface PackedPortrait {
  personId: string
  bytes: Uint8Array
  width: number
  height: number
}

const EXTENSION = '.webp'

const RULES: Record<WebpRefusal, string> = {
  not_webp: 'it is not a WebP image',
  damaged: 'its WebP container is damaged',
  animated: 'it is animated',
  exif: 'it has EXIF metadata, which can tell where it was taken',
  xmp: 'it has XMP metadata, which can tell where it was taken',
  colour_profile: 'it has a colour profile, which can hold any text',
  unknown_chunk: 'it has a part that is not the picture',
}

/** Reads a portrait pack that arrives in parts, and throws at the first broken rule. */
export class PortraitPackReader {
  readonly #limits: PackLimits
  readonly #tar: TarReader
  readonly #seen = new Set<string>()
  #bytes = 0

  constructor(limits = DEFAULT_PACK_LIMITS) {
    this.#limits = limits
    this.#tar = new TarReader(limits.maxImageBytes)
  }

  *read(chunk: Uint8Array): Generator<PackedPortrait> {
    const { maxPackBytes } = this.#limits
    this.#bytes += chunk.length
    if (this.#bytes > maxPackBytes) throw refusedPack(`it is larger than ${maxPackBytes} bytes`)
    for (const file of this.#tar.read(chunk)) yield this.#portrait(file)
  }

  /** Call it after the last chunk. */
  end(): void {
    this.#tar.end()
    if (this.#seen.size === 0) throw refusedPack('there is no portrait in it')
  }

  #portrait({ number, name, bytes }: TarFile): PackedPortrait {
    const { maxPortraits, maxSide } = this.#limits
    if (number > maxPortraits) throw refusedPack(`it has more than ${maxPortraits} entries`)
    const personId = name.slice(0, -EXTENSION.length)
    if (!name.endsWith(EXTENSION) || !isPortraitPersonId(personId)) {
      throw refusedEntry(number, 'its name is not the id of a person followed by .webp')
    }
    if (this.#seen.has(personId)) {
      throw refusedEntry(number, 'the same person has an earlier entry')
    }
    this.#seen.add(personId)

    const verdict = readWebpHeader(bytes)
    if (!verdict.ok) throw refusedEntry(number, RULES[verdict.reason])
    const { width, height } = verdict
    if (width > maxSide || height > maxSide) {
      throw refusedEntry(number, `it is more than ${maxSide} pixels wide or high`)
    }
    return { personId, bytes, width, height }
  }
}
