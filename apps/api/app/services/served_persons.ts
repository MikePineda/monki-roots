import { decodeSnapshot } from '@monkiroots/shared'
import type { CompactSnapshot, TreeSnapshot } from '@monkiroots/shared'
import Snapshot from '#models/snapshot'
import { decompressJson } from '#services/payload_compression'

/** Everybody in a snapshot, by id, and whether they count as living. */
export type LivingByPerson = ReadonlyMap<string, boolean>

/** Trees read at the same time by one family server. */
const KEPT_SNAPSHOTS = 4

/**
 * Who is in a snapshot. Reading one takes a moment and a snapshot never changes,
 * so the last ones stay in memory, by the hash of their content. What may be
 * told about these people is decided on each request, never here.
 */
export class ServedPersons {
  readonly #kept = new Map<string, Promise<LivingByPerson>>()

  of({ id, payloadSha256 }: Snapshot): Promise<LivingByPerson> {
    const persons = this.#kept.get(payloadSha256) ?? readPersons(id)
    // Last in the map is the last one used.
    this.#kept.delete(payloadSha256)
    this.#kept.set(payloadSha256, persons)
    persons.catch(() => this.#kept.delete(payloadSha256))
    for (const oldest of this.#kept.keys()) {
      if (this.#kept.size <= KEPT_SNAPSHOTS) break
      this.#kept.delete(oldest)
    }
    return persons
  }
}

async function readPersons(snapshotId: number): Promise<LivingByPerson> {
  const { payloadBr } = await Snapshot.query()
    .where('id', snapshotId)
    .select('payload_br')
    .firstOrFail()
  const { persons } = decodeSnapshot(
    (await decompressJson(payloadBr)) as CompactSnapshot | TreeSnapshot
  )
  return new Map(persons.map(({ id, living }) => [id, living]))
}
