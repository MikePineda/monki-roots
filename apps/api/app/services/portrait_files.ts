import { createHash } from 'node:crypto'
import { constants, createReadStream } from 'node:fs'
import { lstat, mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { pipeline } from 'node:stream/promises'
import app from '@adonisjs/core/services/app'
import {
  isPortraitFileName,
  partialPortraitName,
  portraitFileName,
  uselessPortraitFiles,
} from '#domain/portrait_file_name'
import { TreeOperationError } from '#domain/tree_operation_error'

/** What is in the folder of a tree: files the store wrote, and how much else. */
interface FolderContent {
  names: string[]
  foreign: number
}

/**
 * The images on the volume: one folder for each tree, one file for each content.
 * It never follows a link, and deletes only files that it wrote: whatever else is
 * in a folder belongs to somebody else.
 */
export class PortraitFiles {
  readonly #folder = app.config.get<string>('portraits.folder')

  /** `null` when the file is not there, or is a link or behind one. */
  async read(treeId: number, sha256: string): Promise<Buffer | null> {
    if ((await this.#stateOf(treeId)) !== 'folder') return null
    try {
      const flag = constants.O_RDONLY | constants.O_NOFOLLOW
      return await readFile(this.#pathOf(treeId, sha256), { flag })
    } catch (error) {
      if (isMissing(error) || codeOf(error) === 'ELOOP') return null
      throw error
    }
  }

  /** Refuses a folder that is a link, which may lead to the files of somebody else, or no folder. */
  async requireOwnFolder(treeId: number): Promise<void> {
    if ((await this.#stateOf(treeId)) !== 'other') return
    throw new TreeOperationError(
      'E_INVALID_PORTRAIT_FOLDER',
      'The folder for the portraits of this tree is a link or not a folder, so it was left alone'
    )
  }

  /** Without reading it: for a file that was found intact a moment ago. */
  async isThere(treeId: number, sha256: string, bytes: number): Promise<boolean> {
    const stats = await lstat(this.#pathOf(treeId, sha256)).catch(() => undefined)
    return stats !== undefined && stats.isFile() && stats.size === bytes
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
    await this.requireOwnFolder(treeId)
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

  /** Deletes what no portrait of the tree names, and returns how much there is that is not ours. */
  async sweep(treeId: number, referenced: ReadonlySet<string>, staleBefore: Date): Promise<number> {
    const { names, foreign } = await this.#contentOf(treeId)
    await this.discard(treeId, uselessPortraitFiles(names, referenced, staleBefore))
    return foreign
  }

  /** Deletes every file of ours of a tree. */
  async clear(treeId: number): Promise<{ deleted: number; foreign: number }> {
    const { names, foreign } = await this.#contentOf(treeId)
    await this.discard(treeId, names)
    return { deleted: names.length, foreign }
  }

  async #contentOf(treeId: number): Promise<FolderContent> {
    await this.requireOwnFolder(treeId)
    try {
      const entries = await readdir(this.#folderOf(treeId), { withFileTypes: true })
      const ours = entries.filter((entry) => entry.isFile() && isPortraitFileName(entry.name))
      return { names: ours.map(({ name }) => name), foreign: entries.length - ours.length }
    } catch (error) {
      if (isMissing(error)) return { names: [], foreign: 0 }
      throw error
    }
  }

  async #stateOf(treeId: number): Promise<'missing' | 'folder' | 'other'> {
    try {
      const stats = await lstat(this.#folderOf(treeId))
      return stats.isDirectory() ? 'folder' : 'other'
    } catch (error) {
      if (isMissing(error)) return 'missing'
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
  return codeOf(error) === 'ENOENT'
}

function codeOf(error: unknown): string | undefined {
  return (error as NodeJS.ErrnoException).code
}
