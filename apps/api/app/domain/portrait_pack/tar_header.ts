import { refusedEntry } from '#domain/portrait_pack/pack_refusal'

export const TAR_BLOCK_BYTES = 512

const NAME = [0, 100] as const
const SIZE = [124, 136] as const
const CHECKSUM = [148, 156] as const
const TYPE = 156
const MAGIC = [257, 265] as const
const PREFIX = [345, 500] as const

const SPACE = 0x20
/** Octal digits, then the spaces and NULs that fill the field. */
const OCTAL = /^ *([0-7]+)[ \0]*$/
const USTAR = 'ustar\0' + '00'

export interface TarHeader {
  /** As written in the archive: nobody checked it. */
  name: string
  size: number
}

/** Reads the header of entry `number`, or throws a refusal that says the rule. */
export function readTarHeader(block: Uint8Array, number: number): TarHeader {
  if (octalIn(block, CHECKSUM) !== checksumOf(block)) {
    throw refusedEntry(number, 'its header is damaged, or the file is not an uncompressed tar')
  }
  if (latin1(block.subarray(...MAGIC)) !== USTAR) {
    throw refusedEntry(number, 'it is not in the ustar format')
  }
  const type = String.fromCharCode(block[TYPE])
  if (type === 'L' || type === 'K' || block[PREFIX[0]] !== 0) {
    throw refusedEntry(number, 'its name is too long, or in a folder')
  }
  if (type !== '0' && type !== '\0') throw refusedEntry(number, 'it is not a regular file')
  const size = octalIn(block, SIZE)
  if (size === null) throw refusedEntry(number, 'its size cannot be read')
  return { name: nameIn(block, number), size }
}

export function isZeroBlock(block: Uint8Array): boolean {
  return block.every((byte) => byte === 0)
}

/** The sum of the bytes of the header, with spaces in the place of the sum itself. */
function checksumOf(block: Uint8Array): number {
  let sum = 0
  for (const [at, byte] of block.entries()) {
    sum += at >= CHECKSUM[0] && at < CHECKSUM[1] ? SPACE : byte
  }
  return sum
}

function octalIn(block: Uint8Array, field: readonly [number, number]): number | null {
  const digits = OCTAL.exec(latin1(block.subarray(...field)))?.[1]
  return digits === undefined ? null : Number.parseInt(digits, 8)
}

function nameIn(block: Uint8Array, number: number): string {
  const field = block.subarray(...NAME)
  const end = field.indexOf(0)
  const name = end === -1 ? field : field.subarray(0, end)
  if (end !== -1 && !isZeroBlock(field.subarray(end))) {
    throw refusedEntry(number, 'its name has a NUL')
  }
  try {
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(name)
  } catch {
    throw refusedEntry(number, 'its name is not UTF-8')
  }
}

function latin1(bytes: Uint8Array): string {
  return String.fromCharCode(...bytes)
}
