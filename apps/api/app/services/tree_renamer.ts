import { inject } from '@adonisjs/core'
import db from '@adonisjs/lucid/services/db'
import type { TransactionClientContract } from '@adonisjs/lucid/types/database'
import { requireTreeName, requireTreeSlug } from '#domain/tree_details'
import { TreeOperationError } from '#domain/tree_operation_error'
import { compressJson, decompressJson } from '#services/payload_compression'
import type { CompressedPayload } from '#services/payload_compression'
import { lockTree } from '#services/tree_lock'
import { TreeRegistry } from '#services/tree_registry'

/** What is absent stays as it is. */
export interface TreeNames {
  slug?: string
  name?: string
}

/** The stored bodies that say the name of their tree: what is served, and the imports behind it. */
const BODIES = [
  { table: 'snapshots', column: 'payload_br' },
  { table: 'imports', column: 'source_payload' },
] as const

type BodyTable = (typeof BODIES)[number]['table']
type Rewritten = Record<BodyTable, Map<number, CompressedPayload>>

/**
 * Changes the address of a tree, its name or both. Cookies, links, assistants, portraits and
 * everything else of a tree know it by its id, which stays, and no address of a tree is
 * stored: so nothing of it opens another tree that takes the old address.
 */
@inject()
export class TreeRenamer {
  constructor(private readonly registry: TreeRegistry) {}

  async rename(current: string, { slug, name }: TreeNames): Promise<void> {
    if (slug === undefined && name === undefined) {
      throw new TreeOperationError(
        'E_INVALID_RENAME_OPTIONS',
        'Say what to change: --slug, --name or both'
      )
    }
    const changes = {
      ...(slug !== undefined && { slug: requireTreeSlug(slug) }),
      ...(name !== undefined && { name: requireTreeName(name) }),
    }
    const tree = await this.registry.require(current)
    // Before the slow part; asked again once nobody else can write.
    if (changes.slug !== undefined) await this.registry.requireFreeSlug(changes.slug)
    const bodies = changes.name === undefined ? null : await this.rewritten(tree.id, changes.name)

    await db.transaction(async (trx) => {
      await lockTree(trx, tree)
      if (changes.slug !== undefined) await this.registry.requireFreeSlug(changes.slug, trx)
      if (bodies !== null) await this.#saveBodies(trx, tree.id, bodies)
      await tree.merge(changes).save()
    })
  }

  /**
   * Every body of the tree with the new name, older versions too: a rollback serves one, and
   * a new policy is built from an import. Slow, so it happens before the transaction.
   */
  private async rewritten(treeId: number, name: string): Promise<Rewritten> {
    const bodies: Rewritten = { snapshots: new Map(), imports: new Map() }
    for (const { table, column } of BODIES) {
      const rows = await db.from(table).where('tree_id', treeId).select('id')
      for (const { id } of rows) {
        // One at a time: decoded, each takes many times its size.
        const row = await db.from(table).where({ id }).select(column).firstOrFail()
        const body = (await decompressJson(row[column])) as Record<string, unknown>
        bodies[table].set(id, await compressJson({ ...body, treeName: name }))
      }
    }
    return bodies
  }

  /** The hash is in the ETag, so a device that kept a body with the old name asks for it again. */
  async #saveBodies(
    trx: TransactionClientContract,
    treeId: number,
    bodies: Rewritten
  ): Promise<void> {
    for (const { table, column } of BODIES) {
      const rows = await trx.from(table).where('tree_id', treeId).select('id')
      if (rows.length !== bodies[table].size || rows.some(({ id }) => !bodies[table].has(id))) {
        throw new TreeOperationError('E_TREE_CHANGED', 'The tree changed meanwhile: run it again')
      }
      for (const [id, { bytes, sha256, rawBytes }] of bodies[table]) {
        await trx
          .from(table)
          .where({ id })
          .update({
            [column]: bytes,
            ...(table === 'snapshots' && { payload_sha256: sha256, raw_bytes: rawBytes }),
          })
      }
    }
  }
}
