/** Size and chunk kinds of a PNG file: pixels, or something said about them. */
export function readPng(file: Buffer): { width: number; height: number; chunks: string[] } {
  if (file.toString('latin1', 1, 4) !== 'PNG') throw new Error('This is not a PNG file.')
  const chunks: string[] = []
  // Each chunk: length, kind, data, checksum.
  for (let at = 8; at < file.length; at += file.readUInt32BE(at) + 12) {
    chunks.push(file.toString('latin1', at + 4, at + 8))
  }
  return { width: file.readUInt32BE(16), height: file.readUInt32BE(20), chunks }
}
