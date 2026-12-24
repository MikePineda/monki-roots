import { decodeSnapshot } from '@monkiroots/shared'
import type { CompactSnapshot, TreeSnapshot } from '@monkiroots/shared'
import Snapshot from '#models/snapshot'
import { ExploredTree } from '#domain/tree_questions/explored_tree'
import { decompressJson } from '#services/payload_compression'

/** Each may take hundreds of megabytes (docs/ARCHITECTURE.md). */
const KEPT_TREES = 2

/**
 * The served snapshots that assistants are reading, indexed. A snapshot never
 * changes, so its id is enough to know it; what is served is asked on each call.
 */
export class ExploredTrees {
  readonly #kept = new Map<string, Promise<ExploredTree>>()

  of(snapshotId: number, legendCutoffYear: number): Promise<ExploredTree> {
    const key = `${snapshotId} ${legendCutoffYear}`
    const known = this.#kept.get(key)
    // Last in the map is the last one used.
    this.#kept.delete(key)
    // Before reading another one: two that are not needed any more would add up with it.
    for (const oldest of this.#kept.keys()) {
      if (this.#kept.size < KEPT_TREES) break
      this.#kept.delete(oldest)
    }
    const tree = known ?? explore(snapshotId, legendCutoffYear)
    this.#kept.set(key, tree)
    tree.catch(() => {
      if (this.#kept.get(key) === tree) this.#kept.delete(key)
    })
    return tree
  }
}

async function explore(snapshotId: number, legendCutoffYear: number): Promise<ExploredTree> {
  const { payloadBr } = await Snapshot.query()
    .where('id', snapshotId)
    .select('payload_br')
    .firstOrFail()
  const payload = (await decompressJson(payloadBr)) as CompactSnapshot | TreeSnapshot
  return new ExploredTree(decodeSnapshot(payload), legendCutoffYear)
}
