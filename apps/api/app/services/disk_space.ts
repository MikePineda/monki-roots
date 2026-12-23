import { statfs } from 'node:fs/promises'

/** A class, so tests can fill the disk. */
export class DiskSpace {
  /** Bytes this process may still write to the volume of `folder`. */
  async free(folder: string): Promise<number> {
    const { bavail, bsize } = await statfs(folder)
    return bavail * bsize
  }
}
