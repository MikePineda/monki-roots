export type WebpRefusal =
  | 'not_webp'
  | 'damaged'
  | 'animated'
  | 'exif'
  | 'xmp'
  | 'colour_profile'
  /** A chunk that is no part of the picture: it may say anything. */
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
  // Free text fits in a profile, and an image without one is sRGB.
  'ICCP': 'colour_profile',
}
const KNOWN_CHUNKS = ['VP8X', 'ALPH', 'VP8 ', 'VP8L']

/** Every order of chunks that a still picture needs. Nothing else has a reason to be there. */
const SIMPLE_LAYOUTS = ['VP8 ', 'VP8L']
const EXTENDED_LAYOUTS = ['VP8X,VP8 ', 'VP8X,VP8L', 'VP8X,ALPH,VP8 ']

/** Flags of `VP8X`, which announce a chunk. */
const ALPHA_FLAG = 0x10
const REFUSED_FLAGS: readonly [number, WebpRefusal][] = [
  [0x02, 'animated'],
  [0x04, 'xmp'],
  [0x08, 'exif'],
  [0x20, 'colour_profile'],
]

/**
 * Whether the bytes are one still WebP picture without metadata, and its size.
 * Reads the container and the headers, never the pixels: a picture whose pixels
 * are damaged passes, and so does one with something written after them.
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
  const layout = chunks.map(({ type }) => type).join()
  const isExtended = EXTENDED_LAYOUTS.includes(layout)
  if (!isExtended && !SIMPLE_LAYOUTS.includes(layout)) return refused('damaged')
  // The picture is the last chunk of every layout.
  const size = bitmapSize(chunks.at(-1)!)
  if (size === null) return refused('damaged')
  const problem = isExtended ? extendedHeaderProblem(chunks[0].data, size, layout) : null
  return problem === null ? { ok: true, ...size } : refused(problem)
}

/** One byte of flags, three reserved ones, and the size of the canvas. */
function extendedHeaderProblem(header: Uint8Array, size: Size, layout: string): WebpRefusal | null {
  if (header.length !== 10) return 'damaged'
  const [flags] = header
  for (const [flag, reason] of REFUSED_FLAGS) if (flags & flag) return reason
  const isReservedUsed = (flags & ~ALPHA_FLAG) !== 0 || uint24At(header, 1) !== 0
  const isAlphaUnannounced = layout.includes('ALPH') && (flags & ALPHA_FLAG) === 0
  const isCanvasTrue =
    uint24At(header, 4) + 1 === size.width && uint24At(header, 7) + 1 === size.height
  return isReservedUsed || isAlphaUnannounced || !isCanvasTrue ? 'damaged' : null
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
    // Chunks start at even positions, after a byte of zero when one is needed.
    const next = end + (end % 2)
    if (next > bytes.length || (next > end && bytes[end] !== 0)) return null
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
