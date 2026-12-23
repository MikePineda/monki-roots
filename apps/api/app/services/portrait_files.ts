import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { pipeline } from 'node:stream/promises'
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
      return await readFile(this.#pathOf(treeId, sha256))
    } catch (error) {
      if (isMissing(error)) return null
      throw error
    }
  }

  /** Without reading it: for a file that was found intact a moment ago. */
  async isThere(treeId: number, sha256: string, bytes: number): Promise<boolean> {
    const stats = await stat(this.#pathOf(treeId, sha256)).catch(() => undefined)
    return stats?.size === bytes
  }

  /** Whether the file has the content its name promises: a disk can damage it, a power cut empty it. */
  async isIntact(treeId: number, sha256: string, bytes: number): Promise<boolean> {
    if (!(await this.isThere(treeId, sha256, bytes))) return false
    const hash = createHash('sha256')
    try {
      await pipeline(createReadStream(this.#pathOf(treeId, sha256)), hash)
    } catch {
      return false
    }
    return hash.digest('hex') === sha256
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

  /** Gives a staged image its real name. False when another command deleted it meanwhile. */
  async accept(treeId: number, name: string, sha256: string): Promise<boolean> {
    try {
      await rename(join(this.#folderOf(treeId), name), this.#pathOf(treeId, sha256))
      return true
    } catch (error) {
      if (isMissing(error)) return false
      throw error
    }
  }

  async discard(treeId: number, names: Iterable<string>): Promise<void> {
    for (const name of names) await rm(join(this.#folderOf(treeId), name), { force: true })
  }

  /** Deletes what no portrait of the tree names. */
  async sweep(treeId: number, referenced: ReadonlySet<string>, staleBefore: Date): Promise<void> {
    const names = await this.#namesIn(treeId)
    await this.discard(treeId, uselessPortraitFiles(names, referenced, staleBefore))
  }

  /** Deletes everything in the folder of a tree, and returns how much there was. */
  async clear(treeId: number): Promise<number> {
    const names = await this.#namesIn(treeId)
    for (const name of names) {
      await rm(join(this.#folderOf(treeId), name), { force: true, recursive: true })
    }
    return names.length
  }

  async #namesIn(treeId: number): Promise<string[]> {
    try {
      return await readdir(this.#folderOf(treeId))
    } catch (error) {
      if (isMissing(error)) return []
      throw error
    }
  }

  #pathOf(treeId: number, sha256: string): string {
    return join(this.#folderOf(treeId), portraitFileName(sha256))
  }

  #folderOf(treeId: number): string {
    return join(this.#folder, String(treeId))
  }
}

function isMissing(error: unknown): boolean {
  return (error as NodeJS.ErrnoException).code === 'ENOENT'
}
