import { constants } from 'node:fs'
import { open } from 'node:fs/promises'
import type { FileHandle } from 'node:fs/promises'

export class NotARegularFileError extends Error {}
export class FileTooLargeError extends Error {}
export class FileGrewError extends Error {}

/**
 * The bytes of a file of at most `maxBytes`. The size of a pipe or a device says nothing of
 * what comes out of it, so only a regular file is read, and never past the size it had.
 */
export async function readRegularFile(path: string, maxBytes: number): Promise<Buffer> {
  // Without `O_NONBLOCK`, opening a pipe waits for somebody to write in it.
  const handle = await open(path, constants.O_RDONLY | constants.O_NONBLOCK)
  try {
    // Of the open file: the path may name another one by now.
    const stats = await handle.stat()
    if (!stats.isFile()) throw new NotARegularFileError()
    if (stats.size > maxBytes) throw new FileTooLargeError()
    return await readUpTo(handle, stats.size)
  } finally {
    await handle.close()
  }
}

/** Everything until the end, which has to come within `size` bytes. */
export async function readUpTo(handle: Pick<FileHandle, 'read'>, size: number): Promise<Buffer> {
  // One byte more tells a file that ends from one that goes on.
  const bytes = Buffer.allocUnsafe(size + 1)
  let length = 0
  while (length < bytes.length) {
    const { bytesRead } = await handle.read(bytes, length, bytes.length - length, null)
    if (bytesRead === 0) return bytes.subarray(0, length)
    length += bytesRead
  }
  throw new FileGrewError()
}
