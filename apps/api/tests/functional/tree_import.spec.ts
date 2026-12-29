import { test } from '@japa/runner'
import { brotliDecompressSync, gzipSync } from 'node:zlib'
import app from '@adonisjs/core/services/app'
import db from '@adonisjs/lucid/services/db'
import { decodeSnapshot, encodeSnapshot, redactLiving } from '@monkiroots/shared'
import type { TreeData, TreeSnapshot } from '@monkiroots/shared'
import {
  CpuBudget,
  smallTree,
  syntheticImportDocument,
  syntheticTree,
} from '@monkiroots/shared/testing'
import { existsSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { TreeFactory } from '#database/factories/tree_factory'
import { PARSER_VERSION } from '#domain/tree_import/parser_version'
import { encodeTreePack } from '#domain/tree_import/tree_pack'
import { TreeOperationError } from '#domain/tree_operation_error'
import Snapshot from '#models/snapshot'
import type Tree from '#models/tree'
import TreeImport from '#models/tree_import'
import { Clock } from '#services/clock'
import { compressJson } from '#services/payload_compression'
import { prepareSnapshot } from '#services/snapshot_publisher'
import { SnapshotRollback } from '#services/snapshot_rollback'
import { TreeImporter } from '#services/tree_importer'
import { writeTreePack } from '#services/tree_pack_writer'
import { TreePolicyChanger } from '#services/tree_policy_changer'
import { TreeSourceFile } from '#services/tree_source_file'
import { TreeFiles } from '#tests/support/tree_files'

const treeIn = (bytes: Buffer): TreeData =>
  decodeSnapshot(JSON.parse(brotliDecompressSync(bytes).toString()) as TreeSnapshot)

const AS_USUAL = { livingPolicy: 'name_only', corrections: [] } as const
const NOW = '2026-01-01T00:00:00.000Z'

/** 20,000 persons take well under two seconds on a laptop; CI is slower. */
const LARGE_IMPORT_CPU_BUDGET_MS = 15_000

test.group('Tree import', (group) => {
  let files: TreeFiles

  group.each.setup(async () => {
    files = await TreeFiles.create()
    return () => files.remove()
  })

  const importFile = async (tree: Tree, path: string) => {
    const importer = await app.container.make(TreeImporter)
    const report = await importer.import(tree.slug, path)
    await tree.refresh()
    return report
  }
  const servedSnapshot = async (tree: Tree) => {
    await tree.refresh()
    return Snapshot.findOrFail(tree.currentSnapshotId)
  }
  const servedVersion = async (tree: Tree) => {
    const { version } = await servedSnapshot(tree)
    return version
  }
  const storedImport = (tree: Tree) =>
    TreeImport.query().where('tree_id', tree.id).orderBy('id', 'desc').firstOrFail()

  test('test_an_import_stores_the_source_and_a_redacted_snapshot', async ({ assert }) => {
    const tree = await TreeFactory.create()

    const report = await files.import(tree, syntheticTree({ personCount: 300 }))

    assert.equal(report.status, 'imported')
    const stored = await storedImport(tree)
    assert.equal(stored.sourceFormat, 'gedcomx_json')
    assert.equal(stored.personCount, 300)
    assert.equal(JSON.parse(stored.statsJson).livingPersons, 3)
    assert.isNotNull(treeIn(stored.sourcePayload).persons[0].birth)
    const snapshot = await Snapshot.findOrFail(tree.currentSnapshotId)
    assert.equal(snapshot.importId, stored.id)
    assert.equal(snapshot.livingPolicy, 'name_only')
    assert.equal(snapshot.rawBytes, brotliDecompressSync(snapshot.payloadBr).length)
    assert.isNull(treeIn(snapshot.payloadBr).persons[0].birth)
  })

  test('test_importing_the_same_file_twice_changes_nothing', async ({ assert }) => {
    const tree = await TreeFactory.create()
    const path = await files.export(syntheticTree())
    await importFile(tree, path)
    const before = await db.from('trees').where('id', tree.id).first()

    const again = await importFile(tree, path)

    assert.deepEqual(again, { status: 'unchanged', version: 1 })
    assert.deepEqual(await db.from('trees').where('id', tree.id).first(), before)
    assert.lengthOf(await TreeImport.query().where('tree_id', tree.id), 1)
    assert.lengthOf(await Snapshot.query().where('tree_id', tree.id), 1)
  })

  test('test_a_new_parser_version_reimports_the_same_file', async ({ assert }) => {
    const tree = await TreeFactory.create()
    const path = await files.export(syntheticTree())
    await importFile(tree, path)
    const { parserVersion } = await storedImport(tree)
    assert.equal(parserVersion, PARSER_VERSION)

    await TreeImport.query().update({ parser_version: PARSER_VERSION - 1 })
    const again = await importFile(tree, path)

    assert.containsSubset(again, { status: 'imported', version: 2 })
    assert.deepEqual(await importFile(tree, path), { status: 'unchanged', version: 2 })
  })

  test('test_twenty_thousand_cycles_import_within_memory_and_time', async ({ assert }) => {
    // Chains of fathers, as long as a tree may be, in which everybody's mother is
    // the person their chain starts from.
    const count = 20_000
    const chain = 1000
    const id = (n: number) => `n${String(n).padStart(5, '0')}`
    const data = smallTree(
      Object.fromEntries(
        Array.from({ length: count }, (_, n) => [
          id(n),
          {
            mother: id(n - (n % chain)),
            ...((n + 1) % chain !== 0 && { father: id(n + 1) }),
          },
        ])
      )
    )
    const tree = await TreeFactory.merge({ rootPersonId: id(0) }).create()
    const path = await files.export(data)

    const budget = new CpuBudget(LARGE_IMPORT_CPU_BUDGET_MS)
    const report = await budget.measureAsync('import', () => importFile(tree, path))

    assert.containsSubset(report, {
      status: 'imported',
      personCount: count,
      warningCounts: { 'cycle_cut.back_edge': count },
    })
    const { warningsJson } = await storedImport(tree)
    assert.isBelow(warningsJson.length, 1_000_000)
    const { counts, warnings } = JSON.parse(warningsJson)
    assert.deepEqual(counts, { 'cycle_cut.back_edge': count })
    assert.lengthOf(warnings, 1000)
    budget.assertKept()
    if (process.env.REPORT_IMPORT) console.log('cycles', budget.report(), warningsJson.length)
  }).timeout(60_000)

  test('test_a_very_deep_tree_full_of_cycles_is_refused_quickly', async ({ assert }) => {
    // One line of fathers in which everybody's mother is the person it starts from.
    const count = 20_000
    const id = (n: number) => `n${String(n).padStart(5, '0')}`
    const data = smallTree(
      Object.fromEntries(
        Array.from({ length: count }, (_, n) => [
          id(n),
          { mother: id(0), ...(n + 1 < count && { father: id(n + 1) }) },
        ])
      )
    )
    const tree = await TreeFactory.merge({ rootPersonId: id(0) }).create()
    const path = await files.export(data)

    const budget = new CpuBudget(LARGE_IMPORT_CPU_BUDGET_MS)
    const refusal = await budget.measureAsync('refusal', () =>
      importFile(tree, path).then(
        () => null,
        (error: unknown) => error
      )
    )

    assert.instanceOf(refusal, TreeOperationError)
    assert.equal((refusal as TreeOperationError).code, 'E_TREE_TOO_DEEP')
    assert.lengthOf(await TreeImport.query().where('tree_id', tree.id), 0)
    budget.assertKept()
    if (process.env.REPORT_IMPORT) console.log('deep and cyclic', budget.report())
  }).timeout(60_000)

  /** A line of fathers this many generations above the root. */
  const lineOf = (generations: number) =>
    smallTree(
      Object.fromEntries(
        Array.from({ length: generations }, (_, n) => [`n${n}`, { father: `n${n + 1}` }])
      )
    )

  test('test_a_tree_deeper_than_a_thousand_generations_is_refused: {$self}')
    .with([1001, 20_000])
    .run(async ({ assert }, generations) => {
      const tree = await TreeFactory.merge({ rootPersonId: 'n0' }).create()
      await files.import(tree, lineOf(3))
      const data = lineOf(generations)
      const paths = [
        await files.export(data),
        await files.write(encodeTreePack(data, '2026-01-01T00:00:00.000Z'), '.tree.json.gz'),
      ]

      for (const path of paths) {
        await assert.rejects(() => importFile(tree, path), /more than 1,000 generations/)
      }
      const packed = join(files.folder, 'deep.tree.json.gz')
      await assert.rejects(() => writeTreePack(paths[0], packed), /more than 1,000 generations/)

      // The tree that was there is still served, and nothing else was kept.
      assert.isFalse(existsSync(packed))
      assert.equal(await servedVersion(tree), 1)
      assert.lengthOf(await TreeImport.query().where('tree_id', tree.id), 1)
      assert.lengthOf(await Snapshot.query().where('tree_id', tree.id), 1)
    })

  test('test_a_tree_of_a_thousand_generations_is_imported', async ({ assert }) => {
    const tree = await TreeFactory.merge({ rootPersonId: 'n0' }).create()

    const report = await files.import(tree, lineOf(1000))

    assert.containsSubset(report, { status: 'imported', personCount: 1001 })
  })

  test('test_a_plain_json_file_imports_like_a_compressed_one', async ({ assert }) => {
    const tree = await TreeFactory.create()

    const report = await importFile(
      tree,
      await files.write(syntheticImportDocument(syntheticTree()), '.json')
    )

    assert.equal(report.status, 'imported')
  })

  test('test_import_reports_cycle_cuts_as_warnings_and_still_succeeds', async ({ assert }) => {
    const tree = await TreeFactory.create()

    const report = await files.import(tree, syntheticTree({ cycles: 2 }))

    assert.equal(report.status, 'imported')
    if (report.status !== 'imported') return
    const cuts = Object.entries(report.warningCounts)
    assert.isTrue(cuts.every(([kind]) => /^cycle_cut\.(back_edge|impossible_dates)$/.test(kind)))
    const { warningsJson } = await storedImport(tree)
    const { counts, warnings } = JSON.parse(warningsJson)
    assert.deepEqual(counts, report.warningCounts)
    assert.isAtLeast(warnings.length, 2)
    assert.containsSubset(warnings[0], { kind: 'cycle_cut' })
  })

  test('test_a_failed_import_changes_nothing', async ({ assert }) => {
    const tree = await TreeFactory.merge({ rootPersonId: 'missing' }).create()

    await assert.rejects(
      () => files.import(tree, syntheticTree()),
      'The file does not have the root person'
    )

    assert.lengthOf(await TreeImport.query().where('tree_id', tree.id), 0)
  })

  test('test_import_stops_a_decompression_bomb', async ({ assert }) => {
    const bomb = await files.write(gzipSync(Buffer.alloc(8 * 1024 * 1024, ' ')))
    const limits = { maxCompressedBytes: 1024 * 1024, maxBytes: 1024 * 1024 }
    const file = await TreeSourceFile.read(bomb, limits)

    await assert.rejects(() => file.json(), 'The file is larger than the import limit')
  })

  test('test_a_file_past_the_limits_is_not_opened', async ({ assert }) => {
    const path = await files.export(syntheticTree())
    const read = (maxCompressedBytes: number, maxBytes: number) => () =>
      TreeSourceFile.read(path, { maxCompressedBytes, maxBytes })

    await assert.rejects(read(100, 1e9), /larger than the import limit/)
    await assert.rejects(read(1e9, 100), /larger than the import limit/)
  })

  test('test_a_damaged_or_missing_file_is_rejected', async ({ assert }) => {
    const whole = gzipSync(JSON.stringify(syntheticImportDocument(syntheticTree())))
    const file = await TreeSourceFile.read(await files.write(whole.subarray(0, 500)))

    await assert.rejects(() => file.json(), 'The compressed file is damaged')
    await assert.rejects(
      () => TreeSourceFile.read(join(files.folder, 'missing')),
      'The file cannot be read'
    )
  })

  test('test_a_year_before_the_common_era_survives_the_round_trip', async ({ assert }) => {
    const tree = await TreeFactory.merge({ rootPersonId: 'me' }).create()
    const event = (year: number, formal: string | null, original: string) => ({
      year,
      formal,
      original,
      placeId: null,
    })

    await files.import(
      tree,
      smallTree({
        me: { father: 'old', living: true },
        old: { born: event(-50, '-0050', '50 BC'), died: event(-1, null, '1 BC') },
      })
    )

    const { payloadBr } = await Snapshot.findOrFail(tree.currentSnapshotId)
    const old = treeIn(payloadBr).persons.find(({ id }) => id === 'old')
    assert.deepEqual(old?.birth, event(-50, '-0050', '50 BC'))
    assert.deepEqual(old?.death, event(-1, null, '1 BC'))
  })

  test('test_pack_then_import_equals_direct_import', async ({ assert }) => {
    const [direct, packed] = await TreeFactory.merge({ name: 'The same name' }).createMany(2)
    const path = await files.export(syntheticTree({ personCount: 500, cycles: 2, spineLength: 90 }))
    const pack = join(files.folder, 'family.tree.json.gz')

    await writeTreePack(path, pack)
    await importFile(direct, path)
    await importFile(packed, pack)

    const [first, second] = [await storedImport(direct), await storedImport(packed)]
    assert.equal(second.sourceFormat, 'tree_pack')
    assert.isTrue(second.sourcePayload.equals(first.sourcePayload))
    assert.equal(second.statsJson, first.statsJson)
    assert.equal(second.warningsJson, first.warningsJson)
    const served = async (tree: Tree) => {
      const { payloadBr } = await servedSnapshot(tree)
      return treeIn(payloadBr)
    }
    assert.deepEqual(await served(packed), await served(direct))
  })

  test('test_an_outdated_pack_stores_nothing', async ({ assert }) => {
    const tree = await TreeFactory.create()
    const outdated = { ...encodeSnapshot(syntheticTree(), '2001-01-01T00:00:00.000Z') }
    const path = join(files.folder, 'old.tree.json.gz')
    await writeFile(path, gzipSync(JSON.stringify(outdated)))

    await assert.rejects(() => importFile(tree, path), /Pack the export again/)
    // Packing it anew would give it a version it does not deserve.
    const again = join(files.folder, 'again.tree.json.gz')
    await assert.rejects(() => writeTreePack(path, again), /Pack the export again/)

    assert.lengthOf(await TreeImport.query().where('tree_id', tree.id), 0)
    await tree.refresh()
    assert.isNull(tree.currentSnapshotId)
  })

  test('test_a_pack_with_an_id_that_begins_with_a_space_is_refused_and_stores_nothing', async ({
    assert,
  }) => {
    const tree = await TreeFactory.merge({ rootPersonId: 'a' }).create()
    await files.import(tree, smallTree({ a: { father: 'b' } }))
    const packOf = (id: string) =>
      files.write(
        encodeTreePack(smallTree({ a: { father: 'b' }, [id]: { father: 'a' } }), NOW),
        '.tree.json.gz'
      )
    // Such an id belongs to somebody a device adds to the tree it shows.
    const path = await packOf(' device:you')

    const refusal = await importFile(tree, path).catch((error: unknown) => error)

    assert.instanceOf(refusal, TreeOperationError)
    assert.equal((refusal as TreeOperationError).code, 'E_INVALID_TREE_PACK')
    assert.equal((refusal as TreeOperationError).message, 'The tree pack is damaged')
    const again = join(files.folder, 'again.tree.json.gz')
    await assert.rejects(() => writeTreePack(path, again), 'The tree pack is damaged')
    assert.isFalse(existsSync(again))

    // The tree that was there is still served, and nothing else was kept.
    assert.equal(await servedVersion(tree), 1)
    assert.lengthOf(await TreeImport.query().where('tree_id', tree.id), 1)
    assert.lengthOf(await Snapshot.query().where('tree_id', tree.id), 1)
    const servedIds = async () => {
      const { payloadBr } = await servedSnapshot(tree)
      return treeIn(payloadBr).persons.map(({ id }) => id)
    }
    assert.sameMembers(await servedIds(), ['a', 'b'])

    // Nothing else was wrong with it: the same pack without the space is imported.
    await importFile(tree, await packOf('device:you'))
    assert.sameMembers(await servedIds(), ['a', 'b', 'device:you'])
  })

  test('test_the_same_export_always_gives_the_same_pack', async ({ assert }) => {
    const path = await files.export(syntheticTree())
    const [one, two] = ['one', 'two'].map((name) => join(files.folder, `${name}.tree.json.gz`))

    await writeTreePack(path, one)
    await writeTreePack(path, two)

    const [first, second] = [await TreeSourceFile.read(one), await TreeSourceFile.read(two)]
    assert.equal(first.sha256, second.sha256)
    await assert.rejects(() => writeTreePack(path, one), /exists already/)
    await assert.rejects(() => writeTreePack(path, `${one}.json`), /ends in .tree.json.gz/)
  })

  test('test_rollback_points_at_the_previous_snapshot', async ({ assert }) => {
    const tree = await TreeFactory.create()
    const rollback = await app.container.make(SnapshotRollback)
    for (const seed of [1, 2, 3]) await files.import(tree, syntheticTree({ seed }))

    assert.equal(await rollback.run(tree.slug), 2)
    assert.equal(await servedVersion(tree), 2)
    assert.equal(await rollback.run(tree.slug), 1)
    await assert.rejects(() => rollback.run(tree.slug), /no earlier snapshot/)
    assert.equal(await servedVersion(tree), 1)

    await files.import(tree, syntheticTree({ seed: 4 }))
    assert.equal(await servedVersion(tree), 4)
  })

  test('test_rollback_never_shows_more_than_the_policy_allows', async ({ assert }) => {
    const tree = await TreeFactory.apply('full').create()
    await files.import(tree, syntheticTree())
    const changer = await app.container.make(TreePolicyChanger)
    await changer.change(tree.slug, { livingPolicy: 'hidden' })

    const rollback = await app.container.make(SnapshotRollback)

    await assert.rejects(() => rollback.run(tree.slug), /the living policy of the tree allows/)
    assert.equal(await servedVersion(tree), 2)
  })

  test('test_only_the_last_five_imports_are_kept', async ({ assert }) => {
    const [tree, other] = await TreeFactory.createMany(2)
    await files.import(other, syntheticTree())
    for (let seed = 1; seed <= 7; seed++) await files.import(tree, syntheticTree({ seed }))

    const imports = await TreeImport.query().where('tree_id', tree.id).orderBy('id')
    const snapshots = await Snapshot.query().where('tree_id', tree.id).orderBy('version')
    assert.lengthOf(imports, 5)
    assert.deepEqual(
      snapshots.map(({ version }) => version),
      [3, 4, 5, 6, 7]
    )
    assert.deepEqual(
      snapshots.map(({ importId }) => importId),
      imports.map(({ id }) => id)
    )
    assert.equal(tree.currentSnapshotId, snapshots[4].id)
    assert.lengthOf(await Snapshot.query().where('tree_id', other.id), 1)
  })

  test('test_policy_change_rebuilds_the_snapshot_without_a_new_file', async ({ assert }) => {
    const tree = await TreeFactory.create()
    await files.import(tree, syntheticTree({ spineLength: 80 }))
    const statsNow = async () => {
      const { statsJson } = await storedImport(tree)
      return JSON.parse(statsJson)
    }
    const before = await statsNow()
    const changer = await app.container.make(TreePolicyChanger)

    assert.equal(
      await changer.change(tree.slug, { livingPolicy: 'hidden', legendCutoffYear: 1900 }),
      2
    )

    await tree.refresh()
    assert.equal(tree.livingPolicy, 'hidden')
    assert.equal(tree.legendCutoffYear, 1900)
    const snapshot = await Snapshot.findOrFail(tree.currentSnapshotId)
    assert.equal(snapshot.livingPolicy, 'hidden')
    assert.equal(treeIn(snapshot.payloadBr).persons[0].displayName, '')
    assert.lengthOf(await TreeImport.query().where('tree_id', tree.id), 1)
    const after = await statsNow()
    assert.isAbove(after.byReliability.legendary, before.byReliability.legendary)

    assert.equal(await changer.change(tree.slug, { livingPolicy: 'full' }), 3)
    const full = await servedSnapshot(tree)
    assert.isNotNull(treeIn(full.payloadBr).persons[0].birth)
  })

  test('test_policy_refuses_an_import_read_by_an_older_parser', async ({ assert }) => {
    const tree = await TreeFactory.create()
    const path = await files.export(syntheticTree())
    await importFile(tree, path)
    await TreeImport.query().update({ parser_version: PARSER_VERSION - 1 })
    const changer = await app.container.make(TreePolicyChanger)
    const change = () => changer.change(tree.slug, { livingPolicy: 'full' })

    await assert.rejects(change, /Import the export again/)

    assert.equal(await servedVersion(tree), 1)
    assert.equal(tree.livingPolicy, 'name_only')
    await importFile(tree, path)
    assert.equal(await change(), 3)
  })

  test('test_rollback_refuses_an_import_read_by_an_older_parser', async ({ assert }) => {
    const tree = await TreeFactory.create()
    await files.import(tree, syntheticTree({ seed: 1 }))
    await TreeImport.query().update({ parser_version: PARSER_VERSION - 1 })
    for (const seed of [2, 3]) await files.import(tree, syntheticTree({ seed }))
    const rollback = await app.container.make(SnapshotRollback)

    // What counts is the import it would publish, not the one served now.
    assert.equal(await rollback.run(tree.slug), 2)
    await assert.rejects(() => rollback.run(tree.slug), /Import the export again/)

    assert.equal(await servedVersion(tree), 2)
  })

  test('test_a_policy_can_be_set_before_the_first_import', async ({ assert }) => {
    const tree = await TreeFactory.create()
    const changer = await app.container.make(TreePolicyChanger)

    assert.isNull(await changer.change(tree.slug, { livingPolicy: 'hidden' }))
    await tree.refresh()
    assert.equal(tree.livingPolicy, 'hidden')
  })

  test('test_an_import_built_on_an_older_policy_is_refused', async ({ assert }) => {
    const tree = await TreeFactory.apply('full').create()
    const path = await files.export(syntheticTree())
    // Another command tightens the policy while this one reads the file.
    const { read } = TreeSourceFile
    TreeSourceFile.read = async (...args) => {
      await db.from('trees').where('id', tree.id).update({ living_policy: 'hidden' })
      return read.apply(TreeSourceFile, args)
    }
    try {
      await assert.rejects(() => importFile(tree, path), /The tree changed meanwhile/)
    } finally {
      TreeSourceFile.read = read
    }
    await tree.refresh()
    assert.isNull(tree.currentSnapshotId)
  })

  test('test_an_import_whose_snapshot_cannot_be_decoded_changes_nothing', async ({
    assert,
    cleanup,
  }) => {
    const tree = await TreeFactory.create()
    await files.import(tree, syntheticTree())
    const rows = async () => [
      await db.from('trees').where('id', tree.id),
      await db.from('imports').where('tree_id', tree.id),
      await db.from('snapshots').where('tree_id', tree.id),
    ]
    const before = await rows()
    // No file gets that far any more, but this time has five digits in its year.
    const now = new Date(Date.UTC(10_000, 0, 1))
    app.container.swap(Clock, () => ({ now: () => now }))
    cleanup(() => app.container.restore(Clock))

    const path = await files.export(syntheticTree({ seed: 2 }))
    const error: any = await importFile(tree, path).catch((reason) => reason)

    assert.equal(error.code, 'E_UNREADABLE_SNAPSHOT')
    assert.deepEqual(await rows(), before)
    const changer = await app.container.make(TreePolicyChanger)
    await assert.rejects(
      () => changer.change(tree.slug, { livingPolicy: 'hidden' }),
      /cannot be read back/
    )
    assert.deepEqual(await rows(), before)
  })

  test('test_failed_queries_never_quote_their_values', async ({ assert }) => {
    const { slug } = await TreeFactory.create()

    const error: any = await TreeFactory.merge({ slug })
      .create()
      .catch((reason) => reason)

    assert.include(error.message, 'UNIQUE')
    assert.notInclude(error.message, slug)
  })

  test('test_served_bytes_stay_within_budget_with_the_new_columns', async ({ assert }) => {
    const size = { personCount: 20_000, depth: 30, spineLength: 120, placeCount: 2000 }
    // The shares of a real tree.
    const rates = { titledRate: 0.3, occupationRate: 0.14, otherNameRate: 0.38 }
    const bytesOf = async (data: TreeData) => {
      const first = encodeSnapshot(redactLiving(data, 'name_only'), new Date(0).toISOString())
      const { bytes } = await compressJson(first)
      const { payloadBr } = await prepareSnapshot(data, AS_USUAL, new Date(0))
      return { first: bytes.length, served: payloadBr.length }
    }

    const plain = await bytesOf(syntheticTree(size))
    const detailed = await bytesOf(syntheticTree({ ...size, ...rates }))

    if (process.env.REPORT_IMPORT) console.log('bytes', { plain, detailed })
    assert.isAbove(detailed.served, plain.served)
    // The columns cost no more than they did in version 1, for the same trees.
    assert.isAtMost(detailed.served - plain.served, detailed.first - plain.first)
    assert.isAtMost(detailed.served / detailed.first, 0.65)
  }).timeout(60_000)

  test('test_the_v2_snapshot_is_at_least_35_percent_smaller_on_a_real_shaped_tree', async ({
    assert,
  }) => {
    const data = syntheticTree({ realShape: true })
    const redacted = redactLiving(data, 'name_only')

    const first = await compressJson(encodeSnapshot(redacted, new Date(0).toISOString()))
    const served = await prepareSnapshot(data, AS_USUAL, new Date(0))

    const saved = 1 - served.payloadBr.length / first.bytes.length
    if (process.env.REPORT_IMPORT) {
      console.log('v1', first.bytes.length, 'v2', served.payloadBr.length, 'saved', saved)
    }
    assert.isAbove(data.persons.length, 23_000)
    assert.isAtLeast(saved, 0.35)
  }).timeout(60_000)

  test('test_the_same_import_always_serves_the_same_bytes', async ({ assert }) => {
    const data = syntheticTree({ realShape: true, personCount: 2000, placeCount: 800 })
    const once = await prepareSnapshot(data, AS_USUAL, new Date(0))
    const again = await prepareSnapshot(structuredClone(data), AS_USUAL, new Date(0))
    assert.equal(again.payloadSha256, once.payloadSha256)
  })

  test('test_twenty_thousand_persons_import_within_the_budget', async ({ assert }) => {
    const tree = await TreeFactory.create()
    const path = await files.export(
      syntheticTree({ personCount: 20_000, depth: 30, spineLength: 120, placeCount: 2000 })
    )

    const budget = new CpuBudget(LARGE_IMPORT_CPU_BUDGET_MS)
    const report = await budget.measureAsync('import', () => importFile(tree, path))

    assert.containsSubset(report, { status: 'imported', personCount: 20_000 })
    budget.assertKept()
    if (process.env.REPORT_IMPORT) console.log(budget.report(), report)
  }).timeout(60_000)
})
