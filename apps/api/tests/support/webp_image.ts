/** WebP files made in code: nothing here is, or ever was, a photo. */

/** One transparent pixel, lossless, as an encoder writes it. */
const PIXEL = [0x2f, 0, 0, 0, 0x10, 0x07, 0x10, 0x11, 0x11, 0x88, 0x88, 0xfe, 0x07]

export interface WebpOptions {
  width?: number
  height?: number
  /** Makes the bytes of one image different from another's. */
  seed?: number
  /** Of zeros after the picture, to make the file heavier. */
  filler?: number
}

/** A real 1 x 1 image by default. With options only its header is true. */
export function losslessWebp(options: WebpOptions = {}): Buffer {
  return webpFile(losslessChunk(options))
}

function losslessChunk({ width = 1, height = 1, seed = 0, filler = 0 }: WebpOptions): Buffer {
  const data = Buffer.concat([Buffer.from(PIXEL), seedBytes(seed), Buffer.alloc(filler)])
  // The alpha bit (28) of the pixel stays.
  data.writeUInt32LE(((1 << 28) | ((height - 1) << 14) | (width - 1)) >>> 0, 1)
  return webpChunk('VP8L', data)
}

function seedBytes(seed: number): Buffer {
  if (seed === 0) return Buffer.alloc(0)
  const bytes = Buffer.alloc(4)
  bytes.writeUInt32LE(seed)
  return bytes
}

/** The header of a lossy key frame and no picture. */
export function lossyWebp(options: WebpOptions = {}): Buffer {
  return webpFile(lossyChunk(options))
}

function lossyChunk({ width = 1, height = 1 }: WebpOptions): Buffer {
  const data = Buffer.from([0x10, 0, 0, 0x9d, 0x01, 0x2a, 0, 0, 0, 0])
  data.writeUInt16LE(width, 6)
  data.writeUInt16LE(height, 8)
  return webpChunk('VP8 ', data)
}

export interface ExtendedOptions extends WebpOptions {
  flags?: number
  /** The picture is lossy, as beside an alpha chunk. */
  lossy?: boolean
  /** Chunks between the header and the picture. */
  before?: Buffer[]
  after?: Buffer[]
  canvas?: { width: number; height: number }
}

/** The extended format, with the chunks that a test wants in it. */
export function extendedWebp(options: ExtendedOptions = {}): Buffer {
  const { width = 1, height = 1, flags = 0, before = [], after = [] } = options
  const canvas = options.canvas ?? { width, height }
  const header = Buffer.alloc(10)
  header[0] = flags
  header.writeUIntLE(canvas.width - 1, 4, 3)
  header.writeUIntLE(canvas.height - 1, 7, 3)
  const picture = options.lossy ? lossyChunk(options) : losslessChunk(options)
  return webpFile(webpChunk('VP8X', header), ...before, picture, ...after)
}

export function webpChunk(type: string, data: Uint8Array): Buffer {
  const head = Buffer.alloc(8)
  head.write(type, 'latin1')
  head.writeUInt32LE(data.length, 4)
  return Buffer.concat([head, data, Buffer.alloc(data.length % 2)])
}

export function webpFile(...chunks: Buffer[]): Buffer {
  const body = Buffer.concat([Buffer.from('WEBP'), ...chunks])
  const head = Buffer.alloc(8)
  head.write('RIFF', 'latin1')
  head.writeUInt32LE(body.length, 4)
  return Buffer.concat([head, body])
}

/** The first bytes of a JPEG. */
export const JPEG = Buffer.from('ffd8ffe000104a46494600010100000100010000ffd9', 'hex')
