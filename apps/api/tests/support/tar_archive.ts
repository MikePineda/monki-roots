export interface TarEntry {
  name: string | Buffer
  bytes?: Uint8Array
  /** `0` is a regular file. */
  type?: string
  prefix?: string
  magic?: string
  /** What the header says, when it is not the truth. */
  size?: string
  checksum?: number
}

const BLOCK = 512

/** A ustar archive, or one that is wrong in the way a test asks for. */
export function tarArchive(entries: TarEntry[], closingBlocks = 2): Buffer {
  return Buffer.concat([...entries.map(entryOf), Buffer.alloc(closingBlocks * BLOCK)])
}

function entryOf(entry: TarEntry): Buffer {
  const { bytes = new Uint8Array(), type = '0', prefix = '', magic = 'ustar\x0000' } = entry
  const header = Buffer.alloc(BLOCK)
  Buffer.from(entry.name).copy(header, 0, 0, 100)
  header.write('0000644\0', 100)
  header.write('0000000\0', 108)
  header.write('0000000\0', 116)
  header.write(entry.size ?? `${bytes.length.toString(8).padStart(11, '0')}\0`, 124, 'latin1')
  header.write('00000000000\0', 136)
  header.write('        ', 148)
  header.write(type, 156)
  header.write(magic, 257, 'latin1')
  header.write(prefix, 345)
  const sum = entry.checksum ?? header.reduce((total, byte) => total + byte, 0)
  header.write(`${sum.toString(8).padStart(6, '0')}\0 `, 148)
  const padding = Buffer.alloc((BLOCK - (bytes.length % BLOCK)) % BLOCK)
  return Buffer.concat([header, bytes, padding])
}

/** A portrait pack: an image for each person. */
export function portraitPack(images: Record<string, Uint8Array>): Buffer {
  return tarArchive(
    Object.entries(images).map(([personId, bytes]) => ({ name: `${personId}.webp`, bytes }))
  )
}
