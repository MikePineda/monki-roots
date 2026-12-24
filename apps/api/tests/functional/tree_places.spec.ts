import { test } from '@japa/runner'
import { brotliDecompressSync, gzipSync } from 'node:zlib'
import ace from '@adonisjs/core/services/ace'
import app from '@adonisjs/core/services/app'
import db from '@adonisjs/lucid/services/db'
import { decodeSnapshot } from '@monkiroots/shared'
import type { LifeEvent, LivingPolicy, TreeData, TreeSnapshot } from '@monkiroots/shared'
import { smallTree } from '@monkiroots/shared/testing'
import ImportTree from '#commands/tree_import'
import TreeList from '#commands/tree_list'
import TreePlaces from '#commands/tree_places'
import TreePolicy from '#commands/tree_policy'
import TreeRollback from '#commands/tree_rollback'
import { TreeFactory } from '#database/factories/tree_factory'
import Snapshot from '#models/snapshot'
import type Tree from '#models/tree'
import TreeImport from '#models/tree_import'
import { PlaceCorrectionStore } from '#services/place_correction_store'
import { PlaceCorrector } from '#services/place_corrector'
import { SnapshotRollback } from '#services/snapshot_rollback'
import { TreeImporter } from '#services/tree_importer'
import { TreePolicyChanger } from '#services/tree_policy_changer'
import { rawGet, unlockCookieFor } from '#tests/support/raw_http'
import { TreeFiles } from '#tests/support/tree_files'

const at = (year: number, placeId: string): LifeEvent => ({
  ...{ year, formal: `+${String(year).padStart(4, '0')}`, original: String(year), placeId },
})
const place = (id: string, name: string, countryCode: string, lng: number) => ({
  ...{ id, name, standardName: null, countryCode, lat: 1, lng },
})

/** Whoever is alive was born in a place of their own, which a correction names too. */
const family = (): TreeData =>
  smallTree(
    {
      me: { living: true, father: 'dad', born: at(1990, 'nest') },
      dad: { father: 'old', born: at(1950, 'town') },
      old: { father: 'older', born: at(500, 'namesake'), died: at(550, 'namesake') },
      older: { father: 'first', born: at(450, 'namesake') },
      first: { born: at(350, 'namesake') },
    },
    {
      places: [
        ...[
          place('nest', 'Nestling Quarzel, Italia', 'IT', 12),
          place('town', 'Fizz, Italia', 'IT', 12),
        ],
        place('namesake', 'Kingdom of Zandrobar, Brasil', 'BR', -50),
      ],
    }
  )
const said = (name: string, centuries: number[] | 'all', country: string | null) => ({
  ...{ place: name, standard: null, centuries, country },
})
const fileOf = (...corrections: ReturnType<typeof said>[]) => ({ version: 1, corrections })
const CORRECTIONS = fileOf(
  said('Kingdom of Zandrobar, Brasil', [6], 'GE'),
  said('Kingdom of Zandrobar, Brasil', [5], 'BR'),
  said('Kingdom of Zandrobar, Brasil', [4], 'MX'),
  said('Nestling Quarzel, Italia', 'all', 'AD'),
  said('Nowhere at all', 'all', 'FR')
)
const SECRETS = /zandrobar|nestling|quarzel|nowhere|fizz, |georgia|\bGE\b|\bAD\b/i

test.group('Corrections of places', (group) => {
  let files: TreeFiles

  group.each.setup(async () => {
    ace.ui.switchMode('raw')
    files = await TreeFiles.create()
    return async () => {
      ace.ui.switchMode('normal')
      await files.remove()
    }
  })

  async function run(command: any, argv: string[]) {
    ace.ui.logger.flushLogs()
    const instance: any = await ace.create(command, argv)
    await instance.exec()
    const lines = ace.ui.logger
      .getLogs()
      .map(({ message }) => message.replace(/^\[ \w+\(\w+\) \] /, ''))
    return { exitCode: instance.exitCode ?? 0, lines, output: lines.join('\n') }
  }
  const load = async (tree: Tree, content: unknown = CORRECTIONS) =>
    run(TreePlaces, [tree.slug, await files.write(content, '.json')])
  const imported = async (livingPolicy: LivingPolicy = 'name_only') => {
    const tree = await TreeFactory.merge({ rootPersonId: 'me', livingPolicy }).create()
    await files.import(tree, family())
    return tree
  }
  const served = async (tree: Tree) => {
    await tree.refresh()
    const { version, payloadBr } = await Snapshot.findOrFail(tree.currentSnapshotId)
    const text = brotliDecompressSync(payloadBr).toString()
    const { persons } = decodeSnapshot(JSON.parse(text) as TreeSnapshot)
    const births = persons.map(({ id, birth }) => [id, birth?.correctedCountry])
    return { version, text, births: Object.fromEntries(births), persons }
  }
  const stored = async (tree: Tree) => {
    const store = await app.container.make(PlaceCorrectionStore)
    const { corrections } = await store.of(tree.id)
    return corrections
  }

  test('test_the_corrections_are_saved_and_served_as_a_new_version', async ({ assert }) => {
    const tree = await imported()

    const { exitCode, lines, output } = await load(tree)

    assert.equal(exitCode, 0)
    assert.deepEqual(lines, [
      'corrections: 5',
      'places matched: 2',
      'events corrected: country 3, doubtful 1, vouched 1',
      'corrections that match no place: 1',
      'corrections without an event in their centuries: 0',
      'corrections to a land before its time: 1',
      `Corrections of ${tree.slug} saved. Serving version 2.`,
    ])
    assert.notMatch(output, SECRETS)
    const { version, births, persons } = await served(tree)
    assert.equal(version, 2)
    assert.deepEqual(births, {
      ...{ me: undefined, dad: undefined, old: 'GE', older: 'BR', first: 'MX' },
    })
    assert.equal(persons.find(({ id }) => id === 'old')?.death?.correctedCountry, 'GE')
    assert.deepEqual(await stored(tree), CORRECTIONS.corrections as any)
  })

  test('test_the_numbers_of_the_cover_follow_and_the_stored_source_does_not', async ({
    assert,
  }) => {
    const tree = await imported()
    const now = async () => {
      const { statsJson, sourcePayload } = await TreeImport.findByOrFail('tree_id', tree.id)
      return { ...JSON.parse(statsJson), source: brotliDecompressSync(sourcePayload).toString() }
    }
    const before = await now()
    await load(tree)
    const after = await now()

    assert.equal(before.distinctBirthCountries, 1)
    assert.equal(after.distinctBirthCountries, 3)
    assert.equal(after.source, before.source)
  })

  test('test_another_file_replaces_the_one_before', async ({ assert }) => {
    const tree = await imported()
    await load(tree)
    const other = fileOf(said('Fizz, Italia', [20], null))

    const path = await files.write(gzipSync(JSON.stringify(other)))
    const { output } = await run(TreePlaces, [tree.slug, path])

    assert.include(output, 'corrections: 1\n')
    const { version, births } = await served(tree)
    assert.equal(version, 3)
    assert.deepEqual([births.dad, births.old, births.older], [null, undefined, undefined])
    assert.deepEqual(await stored(tree), other.corrections as any)
  })

  test('test_clear_leaves_the_tree_as_it_was_imported', async ({ assert }) => {
    const tree = await imported()
    const before = await served(tree)
    await load(tree)

    const { exitCode, lines } = await run(TreePlaces, [tree.slug, '--clear'])

    assert.equal(exitCode, 0)
    assert.deepEqual(lines, [
      'corrections removed: 5',
      `${tree.slug} has no corrections. Serving version 3.`,
    ])
    const after = await served(tree)
    assert.deepEqual(after.persons, before.persons)
    assert.notInclude(after.text, '"corrections"')
    assert.deepEqual(await stored(tree), [])
  })

  test('test_a_new_import_keeps_the_corrections_and_applies_them', async ({ assert }) => {
    const tree = await imported()
    await load(tree)
    // Another export, with other ids for the same places.
    const again = JSON.parse(JSON.stringify(family()).replaceAll('"namesake"', '"elsewhere"'))
    again.persons[1].givenName = 'Quimbo'

    const { output } = await run(ImportTree, [tree.slug, await files.export(again)])

    assert.include(output, 'corrections of places kept and applied: 5\nplaces matched: 2')
    assert.include(output, 'events corrected: country 3, doubtful 1, vouched 1')
    assert.notMatch(output, SECRETS)
    const { version, births } = await served(tree)
    assert.equal(version, 3)
    assert.deepEqual([births.old, births.older], ['GE', 'BR'])
    assert.lengthOf(await stored(tree), 5)
    const { statsJson } = await TreeImport.query()
      .where('tree_id', tree.id)
      .orderBy('id', 'desc')
      .firstOrFail()
    assert.equal(JSON.parse(statsJson).distinctBirthCountries, 3)
  })

  test('test_an_import_of_a_tree_without_corrections_says_nothing_of_them', async ({ assert }) => {
    const tree = await TreeFactory.merge({ rootPersonId: 'me' }).create()
    const { output } = await run(ImportTree, [tree.slug, await files.export(family())])
    assert.notMatch(output, /corrections/)
  })

  test('test_a_change_of_policy_keeps_the_corrections', async ({ assert }) => {
    const tree = await imported()
    await load(tree)
    await run(TreePolicy, [tree.slug, '--legend-cutoff=1400'])
    const { version, births } = await served(tree)
    assert.equal(version, 3)
    assert.equal(births.old, 'GE')
  })

  test('test_the_corrections_may_come_before_the_first_import', async ({ assert }) => {
    const tree = await TreeFactory.merge({ rootPersonId: 'me' }).create()

    const { lines } = await load(tree)

    assert.deepEqual(lines, [
      'corrections: 5',
      `Corrections of ${tree.slug} saved. It has no snapshot yet.`,
    ])
    await files.import(tree, family())
    const { births } = await served(tree)
    assert.equal(births.old, 'GE')
  })

  test('test_a_rollback_serves_the_version_as_it_was_and_keeps_the_list', async ({ assert }) => {
    const tree = await imported()
    await load(tree)
    await run(TreeRollback, [tree.slug])
    const { births } = await served(tree)
    assert.isUndefined(births.old)
    assert.lengthOf(await stored(tree), 5)
  })

  test('test_what_shows_less_after_a_rollback_is_not_undone_by_a_correction', async ({
    assert,
  }) => {
    const tree = await imported('hidden')
    await run(TreePolicy, [tree.slug, '--living=full'])
    await tree.refresh()
    assert.equal(tree.livingPolicy, 'full')
    await run(TreeRollback, [tree.slug])

    for (const refused of [await load(tree), await run(TreePlaces, [tree.slug, '--clear'])]) {
      assert.equal(refused.exitCode, 1)
      assert.include(refused.output, 'tree:policy --living')
    }
    const { version } = await served(tree)
    assert.equal(version, 1)
    assert.deepEqual(await stored(tree), [])
  })

  test('test_an_import_of_an_older_reader_changes_nothing', async ({ assert }) => {
    const tree = await imported()
    await TreeImport.query().where('tree_id', tree.id).update({ parser_version: 1 })

    const { exitCode } = await load(tree)

    assert.equal(exitCode, 1)
    assert.deepEqual(await stored(tree), [])
  })

  test('test_a_refused_file_changes_nothing_and_is_never_quoted: {0}')
    .with([
      ['wrong country', fileOf(said('Kingdom of Zandrobar, Brasil', 'all', 'ZZ')), 'correction 1:'],
      [
        'overlap',
        fileOf(said('Fizz, Italia', [5], 'GE'), said('Fizz, Italia', 'all', 'GE')),
        'correction 2:',
      ],
      [
        'a key twice',
        Buffer.from(JSON.stringify(CORRECTIONS).replace(/}$/, ',"corrections":[]}')),
        'a key is written twice',
      ],
      ['not JSON', Buffer.from('{ "Kingdom of Zandrobar"'), ''],
      ['too large', Buffer.alloc(8 * 1024 * 1024 + 1, ' '), ''],
    ] as [string, any, string][])
    .run(async ({ assert }, [, content, expected]) => {
      const tree = await imported()
      await load(tree)

      const { exitCode, output } = await load(tree, content)

      assert.equal(exitCode, 1)
      assert.include(output, expected)
      assert.notMatch(output, SECRETS)
      const { version } = await served(tree)
      assert.equal(version, 2)
      assert.lengthOf(await stored(tree), 5)
    })

  test('test_the_command_asks_for_a_file_or_for_clear', async ({ assert }) => {
    const tree = await imported()
    for (const argv of [[tree.slug], [tree.slug, 'some.json', '--clear']]) {
      const { exitCode, output } = await run(TreePlaces, argv)
      assert.equal(exitCode, 1)
      assert.include(output, '--clear')
    }
    const missing = await run(TreePlaces, ['nobody', '--clear'])
    assert.equal(missing.exitCode, 1)
  })

  test('test_list_counts_the_corrections_of_each_tree', async ({ assert }) => {
    const [tree] = [await imported(), await imported()]
    await load(tree)
    ace.ui.logger.flushLogs()
    const { output } = await run(TreeList, [])
    const row = (slug: string) => output.split('\n').find((line) => line.startsWith(slug))!
    assert.include(output, 'Corrections')
    assert.match(row(tree.slug), /\|5\|0\s*$/)
  })

  test('test_nothing_tells_that_a_living_person_has_a_correction ({$self})')
    .with(['full', 'name_only', 'hidden'] as const)
    .run(async ({ assert }, policy) => {
      const tree = await imported(policy)
      await load(tree)
      const { text, births, persons } = await served(tree)

      if (policy === 'full') {
        // The owner chose to tell everything of the living, and this is part of it.
        assert.equal(births.me, 'AD')
        return
      }
      assert.isUndefined(births.me)
      assert.isNull(persons.find(({ id }) => id === 'me')?.birth ?? null)
      assert.notMatch(text, /"AD"|Nestling/)
      // The very same bytes as with a file that says nothing of that place.
      const without = CORRECTIONS.corrections.filter(({ country }) => country !== 'AD')
      await load(tree, fileOf(...without))
      const other = await served(tree)
      const undated = (value: string) => value.replace(/"generatedAt":"[^"]*"/, '')
      assert.equal(undated(other.text), undated(text))
      assert.deepEqual(other.persons, persons)
    })

  test('test_no_route_serves_the_list', async ({ assert }) => {
    const tree = await imported()
    await load(tree)
    const cookie = unlockCookieFor(tree)
    const url = `/api/v1/trees/${tree.slug}`

    for (const route of ['/corrections', '/places', '/place-corrections']) {
      const { status } = await rawGet(`${url}${route}`, { cookie })
      assert.equal(status, 404)
    }
    const { text } = await served(tree)
    const summary = await rawGet(url, { cookie })
    // A correction that matches nothing would tell of a place that is not in the tree.
    for (const sent of [text, summary.body.toString()]) {
      assert.notInclude(sent, 'Nowhere at all')
      assert.notInclude(sent, '"centuries"')
    }
  })

  test('test_a_list_that_changes_during_an_import_stops_it', async ({ assert }) => {
    const tree = await TreeFactory.merge({ rootPersonId: 'me' }).create()
    const path = await files.export(family())
    const store = await app.container.make(PlaceCorrectionStore)
    const importer = await app.container.make(TreeImporter)
    const corrector = await app.container.make(PlaceCorrector)
    const corrections = await files.write(CORRECTIONS, '.json')
    const read = store.of.bind(store)
    // The importer reads the list, and the owner loads another one before it writes.
    Object.assign((importer as any).placeCorrections, {
      of: async (treeId: number) => {
        const before = await read(treeId)
        await corrector.load(tree.slug, corrections)
        return before
      },
    })

    await assert.rejects(() => importer.import(tree.slug, path), /changed meanwhile/)
    assert.lengthOf(await db.from('imports').where('tree_id', tree.id), 0)
    assert.lengthOf(await stored(tree), 5)
  })

  test('test_a_policy_never_publishes_without_a_list_that_came_meanwhile', async ({ assert }) => {
    const tree = await imported()
    const changer = await app.container.make(TreePolicyChanger)
    const corrector = await app.container.make(PlaceCorrector)
    const rollback = await app.container.make(SnapshotRollback)
    const store = await app.container.make(PlaceCorrectionStore)
    const path = await files.write(CORRECTIONS, '.json')
    const read = store.of.bind(store)
    // Afterwards the tree serves the version it had, so nothing but the list tells.
    Object.assign((changer as any).corrections, {
      of: async (treeId: number) => {
        const before = await read(treeId)
        await corrector.load(tree.slug, path)
        await rollback.run(tree.slug)
        return before
      },
    })

    await assert.rejects(
      () => changer.change(tree.slug, { legendCutoffYear: 1400 }),
      /changed meanwhile/
    )
    const { version } = await served(tree)
    assert.equal(version, 1)
    assert.notEqual(tree.legendCutoffYear, 1400)
    assert.lengthOf(await stored(tree), 5)
  })

  test('test_a_correction_never_undoes_a_policy_that_came_meanwhile', async ({ assert }) => {
    const tree = await imported()
    const changer = await app.container.make(TreePolicyChanger)
    const corrector = await app.container.make(PlaceCorrector)
    const path = await files.write(CORRECTIONS, '.json')
    const { registry } = corrector as any
    const find = registry.require.bind(registry)
    Object.assign(registry, {
      require: async (slug: string) => {
        const before = await find(slug)
        await changer.change(slug, { livingPolicy: 'hidden' })
        return before
      },
    })

    await assert.rejects(() => corrector.load(tree.slug, path), /changed meanwhile/)
    const { version } = await served(tree)
    assert.equal(version, 2)
    assert.equal(tree.livingPolicy, 'hidden')
    assert.deepEqual(await stored(tree), [])
  })

  test('test_the_largest_file_is_saved', async ({ assert }) => {
    const tree = await imported()
    const many = Array.from({ length: 20_000 }, (_, index) => said(`Fizz ${index}`, 'all', 'GE'))
    const { exitCode, output } = await load(tree, fileOf(...many))
    assert.equal(exitCode, 0)
    assert.include(output, 'corrections that match no place: 20000')
    assert.lengthOf(await stored(tree), 20_000)
  }).timeout(20_000)
})
