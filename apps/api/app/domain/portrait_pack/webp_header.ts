export type WebpRefusal =
  | 'not_webp'
  | 'damaged'
  | 'animated'
  | 'exif'
  | 'xmp'
  /** A chunk that is neither the picture nor its colours: it may say anything. */
  | 'unknown_chunk'

export type WebpVerdict =
  { ok: true; width: number; height: number } | { ok: false; reason: WebpRefusal }

interface Size {
  width: number
  height: number
}

interface Chunk {
  type: string
  data: Uint8Array
}

const REFUSED_CHUNKS: Record<string, WebpRefusal> = {
  'ANIM': 'animated',
  'ANMF': 'animated',
  'EXIF': 'exif',
  'XMP ': 'xmp',
}
const BITMAPS = ['VP8 ', 'VP8L']
const KNOWN_CHUNKS = ['VP8X', 'ICCP', 'ALPH', ...BITMAPS]

/** Flags of `VP8X`, which announce a chunk that comes later. */
const REFUSED_FLAGS: readonly [number, WebpRefusal][] = [
  [0x02, 'animated'],
  [0x04, 'xmp'],
  [0x08, 'exif'],
]

/**
 * Whether the bytes are one still WebP picture without metadata, and its size.
 * Reads the container and the headers, never the pixels: a picture whose pixels
 * are damaged passes.
 */
export function readWebpHeader(bytes: Uint8Array): WebpVerdict {
  if (textAt(bytes, 0) !== 'RIFF' || textAt(bytes, 8) !== 'WEBP') return refused('not_webp')
  // Nothing may follow the container either.
  if (uint32At(bytes, 4) + 8 !== bytes.length) return refused('damaged')
  const chunks = chunksOf(bytes)
  if (chunks === null) return refused('damaged')

  for (const { type } of chunks) {
    if (type in REFUSED_CHUNKS) return refused(REFUSED_CHUNKS[type])
    if (!KNOWN_CHUNKS.includes(type)) return refused('unknown_chunk')
  }
  const [first] = chunks
  const bitmaps = chunks.filter(({ type }) => BITMAPS.includes(type))
  if (bitmaps.length !== 1) return refused('damaged')
  const size = bitmapSize(bitmaps[0])
  if (size === null) return refused('damaged')
  // The simple format is the bitmap alone; only the extended one has more chunks.
  if (first.type !== 'VP8X') return chunks.length === 1 ? { ok: true, ...size } : refused('damaged')

  if (first.data.length !== 10) return refused('damaged')
  for (const [flag, reason] of REFUSED_FLAGS) if (first.data[0] & flag) return refused(reason)
  const canvas = { width: uint24At(first.data, 4) + 1, height: uint24At(first.data, 7) + 1 }
  if (canvas.width !== size.width || canvas.height !== size.height) return refused('damaged')
  const types = chunks.map(({ type }) => type)
  if (new Set(types).size !== types.length) return refused('damaged')
  return { ok: true, ...size }
}

function refused(reason: WebpRefusal): WebpVerdict {
  return { ok: false, reason }
}

/** `null` when a chunk does not fit, or there is none. */
function chunksOf(bytes: Uint8Array): Chunk[] | null {
  const chunks: Chunk[] = []
  let at = 12
  while (at < bytes.length) {
    if (at + 8 > bytes.length) return null
    const start = at + 8
    const end = start + uint32At(bytes, at + 4)
    // Chunks start at even positions.
    const next = end + (end % 2)
    if (next > bytes.length) return null
    chunks.push({ type: textAt(bytes, at), data: bytes.subarray(start, end) })
    at = next
  }
  return chunks.length === 0 ? null : chunks
}

function bitmapSize({ type, data }: Chunk): Size | null {
  return type === 'VP8L' ? losslessSize(data) : lossySize(data)
}

/** A signature, 14 bits for each side less one, a bit for alpha, 3 for the version. */
function losslessSize(data: Uint8Array): Size | null {
  if (data.length < 5 || data[0] !== 0x2f) return null
  const bits = uint32At(data, 1)
  if (bits >>> 29 !== 0) return null
  return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 }
}

/** A key frame: 3 bytes of tag, the start code, 14 bits for each side and 2 of scale. */
function lossySize(data: Uint8Array): Size | null {
  if (data.length < 10 || (data[0] & 1) !== 0) return null
  if (data[3] !== 0x9d || data[4] !== 0x01 || data[5] !== 0x2a) return null
  const width = (data[6] | (data[7] << 8)) & 0x3fff
  const height = (data[8] | (data[9] << 8)) & 0x3fff
  return width === 0 || height === 0 ? null : { width, height }
}

function textAt(bytes: Uint8Array, at: number): string {
  return String.fromCharCode(...bytes.subarray(at, at + 4))
}

function uint24At(bytes: Uint8Array, at: number): number {
  return bytes[at] | (bytes[at + 1] << 8) | (bytes[at + 2] << 16)
}

function uint32At(bytes: Uint8Array, at: number): number {
  return (uint24At(bytes, at) | (bytes[at + 3] << 24)) >>> 0
}
