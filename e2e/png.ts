export interface PngFile {
  width: number
  height: number
  /** Kinds, in order: pixels, or something said about them. */
  chunks: string[]
  /** The whole `eXIf` chunk in hexadecimal; `null` without one. */
  exif: string | null
}

export function readPng(file: Buffer): PngFile {
  if (file.toString('latin1', 1, 4) !== 'PNG') throw new Error('This is not a PNG file.')
  const chunks: string[] = []
  let exif: string | null = null
  // Each chunk: length, kind, data, checksum.
  for (let at = 8; at < file.length; at += file.readUInt32BE(at) + 12) {
    const kind = file.toString('latin1', at + 4, at + 8)
    chunks.push(kind)
    if (kind === 'eXIf') exif = file.toString('hex', at + 8, at + 8 + file.readUInt32BE(at))
  }
  return { width: file.readUInt32BE(16), height: file.readUInt32BE(20), chunks, exif }
}
