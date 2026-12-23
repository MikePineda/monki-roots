import { existsSync } from 'node:fs'
import { mkdtemp, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import app from '@adonisjs/core/services/app'
import type Tree from '#models/tree'

const SETTING = 'portraits.folder'

/** A folder of its own for the portraits of one test. Call `remove` when it ends. */
export class PortraitFolder {
  readonly #configured = app.config.get<string>(SETTING)

  private constructor(readonly path: string) {
    app.config.set(SETTING, path)
  }

  static async create(): Promise<PortraitFolder> {
    return new PortraitFolder(await mkdtemp(join(tmpdir(), 'monkiroots-portraits-')))
  }

  /** Everything in the folder of a tree, hidden files included. */
  async namesOf(tree: Tree): Promise<string[]> {
    const folder = join(this.path, String(tree.id))
    const names = existsSync(folder) ? await readdir(folder) : []
    return names.sort()
  }

  remove(): Promise<void> {
    app.config.set(SETTING, this.#configured)
    return rm(this.path, { recursive: true, force: true })
  }
}
