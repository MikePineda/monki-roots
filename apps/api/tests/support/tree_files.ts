import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import app from '@adonisjs/core/services/app'
import type { TreeData } from '@monkiroots/shared'
import { syntheticImportDocument } from '@monkiroots/shared/testing'
import type Tree from '#models/tree'
import { TreeImporter } from '#services/tree_importer'

/** A folder for the files of one test. Call `remove` when it ends. */
export class TreeFiles {
  #written = 0

  private constructor(readonly folder: string) {}

  static async create(): Promise<TreeFiles> {
    return new TreeFiles(await mkdtemp(join(tmpdir(), 'monkiroots-trees-')))
  }

  async write(content: unknown, extension = '.json.gz'): Promise<string> {
    const path = join(this.folder, `${++this.#written}${extension}`)
    const bytes =
      content instanceof Uint8Array ? Buffer.from(content) : Buffer.from(JSON.stringify(content))
    const isCompressed = extension.endsWith('.gz') && !(content instanceof Uint8Array)
    await writeFile(path, isCompressed ? gzipSync(bytes) : bytes)
    return path
  }

  export(tree: TreeData, detailsPass = true): Promise<string> {
    return this.write(syntheticImportDocument(tree, { detailsPass }))
  }

  /** Imports `data` into `tree`, whose attributes are refreshed. */
  async import(tree: Tree, data: TreeData) {
    const importer = await app.container.make(TreeImporter)
    const report = await importer.import(tree.slug, await this.export(data))
    await tree.refresh()
    return report
  }

  remove(): Promise<void> {
    return rm(this.folder, { recursive: true, force: true })
  }
}
