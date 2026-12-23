import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import app from '@adonisjs/core/services/app'
import {
  partialPortraitName,
  portraitFileName,
  uselessPortraitFiles,
} from '#domain/portrait_file_name'

/** The images on the volume: one folder for each tree, one file for each content. */
export class PortraitFiles {
  readonly #folder = app.config.get<string>('portraits.folder')

  /** `null` when the file is not there. */
  async read(treeId: number, sha256: string): Promise<Buffer | null> {
    try {
      return await readFile(join(this.#folderOf(treeId), portraitFileName(sha256)))
    } catch (error) {
      if (isMissing(error)) return null
      throw error
    }
  }

  /** The size too: a power cut can leave a file with its name and without its content. */
  async has(treeId: number, sha256: string, bytes: number): Promise<boolean> {
    const path = join(this.#folderOf(treeId), portraitFileName(sha256))
    const stats = await stat(path).catch(() => undefined)
    return stats?.size === bytes
  }

  /** Writes an image under a name that nothing reads, and returns that name. */
  async stage(
    treeId: number,
    { sha256, bytes }: { sha256: string; bytes: Uint8Array },
    { startedAt, id }: { startedAt: Date; id: string }
  ): Promise<string> {
    const folder = this.#folderOf(treeId)
    await mkdir(folder, { recursive: true, mode: 0o700 })
    const name = partialPortraitName(sha256, startedAt, id)
    await writeFile(join(folder, name), bytes, { mode: 0o600 })
    return name
  }

  /** Gives a staged image its real name. */
  async accept(treeId: number, name: string, sha256: string): Promise<void> {
    const folder = this.#folderOf(treeId)
    await rename(join(folder, name), join(folder, portraitFileName(sha256)))
  }

  async discard(treeId: number, names: Iterable<string>): Promise<void> {
    for (const name of names) await rm(join(this.#folderOf(treeId), name), { force: true })
  }

  /** Deletes what no portrait of the tree names. */
  async sweep(treeId: number, referenced: ReadonlySet<string>, now: Date): Promise<void> {
    const names = await readdir(this.#folderOf(treeId)).catch((error: unknown) => {
      if (isMissing(error)) return []
      throw error
    })
    await this.discard(treeId, uselessPortraitFiles(names, referenced, now))
  }

  #folderOf(treeId: number): string {
    return join(this.#folder, String(treeId))
  }
}

function isMissing(error: unknown): boolean {
  return (error as NodeJS.ErrnoException).code === 'ENOENT'
}
