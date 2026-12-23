import { randomBytes } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { inject } from '@adonisjs/core'
import db from '@adonisjs/lucid/services/db'
import type { TransactionClientContract } from '@adonisjs/lucid/types/database'
import { DateTime } from 'luxon'
import Portrait from '#models/portrait'
import Snapshot from '#models/snapshot'
import type Tree from '#models/tree'
import { portraitChanges } from '#domain/portrait_changes'
import { abandonedBefore } from '#domain/portrait_file_name'
import { PortraitPackReader } from '#domain/portrait_pack/portrait_pack_reader'
import type { PackedPortrait } from '#domain/portrait_pack/portrait_pack_reader'
import { isPortraitPersonId } from '#domain/portrait_pack/portrait_person_id'
import { TreeOperationError } from '#domain/tree_operation_error'
import { Clock } from '#services/clock'
import { sha256Of } from '#services/payload_compression'
import { PortraitFiles } from '#services/portrait_files'
import { ServedPersons } from '#services/served_persons'
import type { LivingByPerson } from '#services/served_persons'
import { lockTree } from '#services/tree_lock'
import { TreeRegistry } from '#services/tree_registry'

export interface PortraitReport {
  stored: number
  replaced: number
  unchanged: number
  /** What is in the folder of the tree that no load wrote. It stays. */
  foreign: number
  /** The same images, whose file was missing or damaged and is written again. */
  repaired: number
  /** Entries for people the served import does not have. */
  skippedUnknown: number
  removed: number
  /** Of the images stored and replaced. */
  bytes: number
  /** People of the import whose id can never name an entry of a pack. */
  unnameable: number
}

/** A portrait of the pack, whose image is on the disk already. */
interface ReadPortrait {
  personId: string
  sha256: string
  bytes: number
  width: number
  height: number
}

/** SQLite takes a limited number of values in one statement. */
const ROWS_PER_STATEMENT = 500

/** Loads the portraits of a tree from a pack, all or nothing. */
@inject()
export class PortraitLoader {
  constructor(
    private readonly registry: TreeRegistry,
    private readonly clock: Clock,
    private readonly files: PortraitFiles,
    private readonly servedPersons: ServedPersons
  ) {}

  async load(slug: string, path: string, { prune = false } = {}): Promise<PortraitReport> {
    const tree = await this.registry.require(slug)
    const persons = await this.#personsOf(tree)
    await this.files.requireOwnFolder(tree.id)
    const staging = new Staging(this.files, tree.id, this.clock.now())
    let report: Omit<PortraitReport, 'foreign'>
    try {
      const named = new Set<string>()
      const packed: ReadPortrait[] = []
      for await (const { personId, bytes, width, height } of portraitsIn(path)) {
        named.add(personId)
        if (!persons.has(personId)) continue
        const sha256 = await staging.add(bytes)
        packed.push({ personId, sha256, bytes: bytes.length, width, height })
      }

      const changes = await db.transaction(async (trx) => {
        await lockTree(trx, tree)
        // The files first: a row never names one that is not there.
        const accepted = await staging.accept(packed)
        const current = await this.#hashesOf(trx, tree)
        const changed = portraitChanges(current, packed, { named, prune })
        const written = [...changed.stored, ...changed.replaced]
        await this.#delete(trx, tree, [
          ...changed.replaced.map(({ personId }) => personId),
          ...changed.removed,
        ])
        await this.#insert(trx, tree, written)
        const repaired = changed.unchanged.filter(({ sha256 }) => accepted.has(sha256))
        return { ...changed, written, repaired }
      })
      report = {
        stored: changes.stored.length,
        replaced: changes.replaced.length,
        unchanged: changes.unchanged.length - changes.repaired.length,
        repaired: changes.repaired.length,
        skippedUnknown: named.size - packed.length,
        removed: changes.removed.length,
        bytes: changes.written.reduce((total, { bytes }) => total + bytes, 0),
        unnameable: [...persons.keys()].filter((id) => !isPortraitPersonId(id)).length,
      }
    } catch (error) {
      await staging.discard()
      // Files that were accepted before the transaction failed. The next load
      // looks for them too, so a second failure must not hide the first.
      await this.#sweep(tree, abandonedBefore(this.clock.now())).catch(() => {})
      throw error
    }
    // Pruning leaves only what the pack names, so an unfinished load goes too, of any age.
    const now = this.clock.now()
    const foreign = await this.#sweep(tree, prune ? now : abandonedBefore(now))
    return { ...report, foreign }
  }

  /**
   * Removes every portrait of the tree and every file of ours in its folder. The files go
   * before the commit: if it fails, a new load writes them again, while the other
   * way round images would stay behind. A load that is still reading its pack
   * loses its files as well, and fails.
   */
  async clear(slug: string): Promise<{ removed: number; deleted: number; foreign: number }> {
    const tree = await this.registry.require(slug)
    return db.transaction(async (trx) => {
      await lockTree(trx, tree)
      const { size } = await this.#hashesOf(trx, tree)
      await Portrait.query({ client: trx }).where('tree_id', tree.id).delete()
      return { removed: size, ...(await this.files.clear(tree.id)) }
    })
  }

  /** The people of the served import. Without one, every portrait would be of a stranger. */
  async #personsOf(tree: Tree): Promise<LivingByPerson> {
    if (tree.currentSnapshotId === null) {
      throw new TreeOperationError(
        'E_NOTHING_IMPORTED',
        'The tree has no import yet: run tree:import first'
      )
    }
    const snapshot = await Snapshot.query()
      .where('id', tree.currentSnapshotId)
      .select('id', 'payload_sha256')
      .firstOrFail()
    return this.servedPersons.of(snapshot)
  }

  async #hashesOf(trx: TransactionClientContract, tree: Tree): Promise<Map<string, string>> {
    const rows = await trx
      .from('portraits')
      .where('tree_id', tree.id)
      .select('person_id as personId', 'sha256')
    return new Map(rows.map(({ personId, sha256 }) => [personId, sha256]))
  }

  async #delete(trx: TransactionClientContract, tree: Tree, personIds: string[]): Promise<void> {
    for (const some of inParts(personIds)) {
      await Portrait.query({ client: trx })
        .where('tree_id', tree.id)
        .whereIn('person_id', some)
        .delete()
    }
  }

  async #insert(trx: TransactionClientContract, tree: Tree, rows: ReadPortrait[]): Promise<void> {
    const createdAt = DateTime.fromJSDate(this.clock.now()).toFormat(trx.dialect.dateTimeFormat)
    for (const some of inParts(rows)) {
      await trx.table('portraits').multiInsert(
        some.map(({ personId, ...image }) => ({
          ...image,
          tree_id: tree.id,
          person_id: personId,
          created_at: createdAt,
        }))
      )
    }
  }

  /**
   * After the commit, so a failure never leaves a row without its file. The
   * write lock keeps another load from accepting a file that this one deletes.
   */
  async #sweep(tree: Tree, staleBefore: Date): Promise<number> {
    return db.transaction(async (trx) => {
      await trx.from('trees').where('id', tree.id).update({ id: tree.id })
      const hashes = await this.#hashesOf(trx, tree)
      return this.files.sweep(tree.id, new Set(hashes.values()), staleBefore)
    })
  }
}

/** The images of a load, under temporary names until the whole pack is accepted. */
class Staging {
  readonly #run = randomBytes(4).toString('hex')
  /** Hash of each image to the temporary name of its file. */
  readonly #names = new Map<string, string>()
  readonly #present = new Set<string>()

  constructor(
    private readonly files: PortraitFiles,
    private readonly treeId: number,
    private readonly startedAt: Date
  ) {}

  /** Writes an image unless it is there and intact, and returns its hash. */
  async add(bytes: Uint8Array): Promise<string> {
    const sha256 = sha256Of(bytes)
    if (this.#names.has(sha256) || this.#present.has(sha256)) return sha256
    if (await this.files.isIntact(this.treeId, sha256, bytes.length)) {
      this.#present.add(sha256)
      return sha256
    }
    const run = { startedAt: this.startedAt, id: this.#run }
    this.#names.set(sha256, await this.files.stage(this.treeId, { sha256, bytes }, run))
    return sha256
  }

  /**
   * With the tree locked: another command may have deleted what was there before,
   * or what this load wrote. Returns the hashes of the files it put in place.
   */
  async accept(portraits: readonly ReadPortrait[]): Promise<ReadonlySet<string>> {
    for (const { sha256, bytes } of portraits) {
      if (!this.#present.has(sha256)) continue
      if (!(await this.files.isThere(this.treeId, sha256, bytes))) throw changedMeanwhile()
    }
    const accepted = new Set<string>()
    for (const [sha256, name] of this.#names) {
      if (!(await this.files.accept(this.treeId, name, sha256))) throw changedMeanwhile()
      this.#names.delete(sha256)
      accepted.add(sha256)
    }
    return accepted
  }

  /** Whatever was not accepted. */
  discard(): Promise<void> {
    return this.files.discard(this.treeId, this.#names.values())
  }
}

function changedMeanwhile(): TreeOperationError {
  return new TreeOperationError('E_TREE_CHANGED', 'The tree changed meanwhile: run it again')
}

async function* portraitsIn(path: string): AsyncGenerator<PackedPortrait> {
  const reader = new PortraitPackReader()
  for await (const chunk of bytesOf(path)) yield* reader.read(chunk)
  reader.end()
}

async function* bytesOf(path: string): AsyncGenerator<Buffer> {
  try {
    yield* createReadStream(path)
  } catch {
    // Its own message has the path, which may name somebody.
    throw new TreeOperationError('E_UNREADABLE_FILE', 'The file cannot be read')
  }
}

function* inParts<T>(values: readonly T[]): Generator<T[]> {
  for (let at = 0; at < values.length; at += ROWS_PER_STATEMENT) {
    yield values.slice(at, at + ROWS_PER_STATEMENT)
  }
}
