import { test } from '@japa/runner'
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { stat } from 'node:fs/promises'
import { join } from 'node:path'
import { Writable } from 'node:stream'
import { Logger } from '@adonisjs/core/logger'
import { Secret } from '@adonisjs/core/helpers'
import ace from '@adonisjs/core/services/ace'
import app from '@adonisjs/core/services/app'
import hash from '@adonisjs/core/services/hash'
import db from '@adonisjs/lucid/services/db'
import type { TreeData } from '@monkiroots/shared'
import { syntheticImportDocument, syntheticTree } from '@monkiroots/shared/testing'
import ImportTree from '#commands/tree_import'
import TreeCreate from '#commands/tree_create'
import TreeList from '#commands/tree_list'
import TreePack from '#commands/tree_pack'
import TreePassphrase from '#commands/tree_passphrase'
import TreePolicy from '#commands/tree_policy'
import TreeRollback from '#commands/tree_rollback'
import { FACTORY_PASSPHRASE, TreeFactory } from '#database/factories/tree_factory'
import { PARSER_VERSION } from '#domain/tree_import/parser_version'
import Snapshot from '#models/snapshot'
import Tree from '#models/tree'
import TreeImport from '#models/tree_import'
import { Clock } from '#services/clock'
import { InvitationRegistry } from '#services/invitation_registry'
import { LOG_REDACTION } from '#services/log_redaction'
import { GrantRegistry } from '#services/oauth/grant_registry'
import { CONFIRMATION_QUESTION, PASSPHRASE_QUESTION } from '#services/passphrase_prompt'
import { TreeRegistry } from '#services/tree_registry'
import env from '#start/env'
import { unsetEnv } from '#tests/support/unset_env'
import { TreeFiles } from '#tests/support/tree_files'

const PASSPHRASE = 'zelpha counts green hats'

test.group('Tree commands', (group) => {
  let files: TreeFiles

  group.each.setup(async () => {
    ace.ui.switchMode('raw')
    files = await TreeFiles.create()
    return async () => {
      ace.ui.switchMode('normal')
      unsetEnv('TREE_PASSPHRASE')
      await files.remove()
    }
  })

  /** Runs a command and returns it with everything it printed. */
  async function run(command: any, argv: string[], answers: string[] = []) {
    ace.ui.logger.flushLogs()
    const instance: any = await ace.create(command, argv)
    for (const [index, answer] of answers.entries()) {
      instance.prompt
        .trap(index === 0 ? PASSPHRASE_QUESTION : CONFIRMATION_QUESTION)
        .replyWith(answer)
    }
    await instance.exec()
    const output = ace.ui.logger
      .getLogs()
      .map(({ message }) => message)
      .join('\n')
    return { exitCode: instance.exitCode ?? 0, output }
  }

  test('test_create_asks_for_the_passphrase_twice', async ({ assert }) => {
    const argv = ['glim', '--name=The Glimworths', '--root=S000001']

    const { exitCode, output } = await run(TreeCreate, argv, [PASSPHRASE, PASSPHRASE])

    assert.equal(exitCode, 0)
    assert.notInclude(output, PASSPHRASE)
    const tree = await Tree.findByOrFail('slug', 'glim')
    assert.equal(tree.name, 'The Glimworths')
    assert.equal(tree.rootPersonId, 'S000001')
    assert.equal(tree.livingPolicy, 'name_only')
    assert.equal(tree.legendCutoffYear, 1500)
    assert.equal(tree.passphraseVersion, 1)
    assert.isTrue(tree.passphraseHash.startsWith('$scrypt$'))
    assert.isTrue(await hash.verify(tree.passphraseHash, PASSPHRASE))
  })

  test('test_create_reads_the_passphrase_from_the_environment', async ({ assert }) => {
    env.set('TREE_PASSPHRASE', new Secret(PASSPHRASE))

    const { exitCode } = await run(TreeCreate, ['glim', '--name=G', '--root=S000001'])

    assert.equal(exitCode, 0)
    const { passphraseHash } = await Tree.findByOrFail('slug', 'glim')
    assert.isTrue(await hash.verify(passphraseHash, PASSPHRASE))
  })

  test('test_create_refuses_{code}')
    .with([
      { code: 'E_PASSPHRASE_TOO_SHORT', slug: 'glim', answers: ['short'] },
      { code: 'E_PASSPHRASE_MISMATCH', slug: 'glim', answers: [PASSPHRASE, `${PASSPHRASE}!`] },
      { code: 'E_INVALID_SLUG', slug: 'Not A Slug', answers: [] },
      { code: 'E_TREE_EXISTS', slug: 'taken', answers: [] },
    ])
    .run(async ({ assert }, { code, slug, answers }) => {
      await TreeFactory.merge({ slug: 'taken' }).create()

      const { exitCode, output } = await run(
        TreeCreate,
        [slug, '--name=G', '--root=S000001'],
        answers
      )

      assert.equal(exitCode, 1)
      assert.include(output, code)
      assert.lengthOf(await Tree.all(), 1)
    })

  test('test_passphrase_changes_it_and_bumps_its_version', async ({ assert }) => {
    const tree = await TreeFactory.create()

    const { exitCode } = await run(TreePassphrase, [tree.slug], [PASSPHRASE, PASSPHRASE])

    assert.equal(exitCode, 0)
    await tree.refresh()
    assert.equal(tree.passphraseVersion, 2)
    assert.isTrue(await hash.verify(tree.passphraseHash, PASSPHRASE))
    assert.isFalse(await hash.verify(tree.passphraseHash, FACTORY_PASSPHRASE))
  })

  test('test_import_policy_rollback_and_list_work_together', async ({ assert }) => {
    const tree = await TreeFactory.create()
    const path = await files.export(syntheticTree({ cycles: 1 }))

    const imported = await run(ImportTree, [tree.slug, path])
    assert.equal(imported.exitCode, 0)
    assert.include(imported.output, 'persons: 300 (3 living)')
    assert.match(imported.output, /warning cycle_cut\.\w+: 1/)
    assert.include(imported.output, 'places: 20 (0 with a country)')
    assert.include(imported.output, 'places by precision: point 15, locality 0')
    assert.include(imported.output, 'places by match: country 0')
    assert.include(imported.output, 'places too broad for one country: 0')
    const again = await run(ImportTree, [tree.slug, path])
    assert.include(again.output, 'unchanged')

    const policy = await run(TreePolicy, [tree.slug, '--living=hidden', '--legend-cutoff=1600'])
    assert.equal(policy.exitCode, 0)
    await tree.refresh()
    assert.equal(tree.livingPolicy, 'hidden')
    assert.equal(tree.legendCutoffYear, 1600)
    const snapshot = await Snapshot.findOrFail(tree.currentSnapshotId)
    assert.equal(snapshot.version, 2)

    await files.import(tree, syntheticTree({ seed: 2 }))
    const rollback = await run(TreeRollback, [tree.slug])
    assert.equal(rollback.exitCode, 0)
    assert.include(rollback.output, 'Serving version 2')

    const list = await run(TreeList, [])
    assert.equal(list.exitCode, 0)
    assert.include(list.output, tree.slug)
    assert.include(list.output, '300')
  })

  test('test_import_and_pack_print_how_many_events_are_out_of_their_time', async ({ assert }) => {
    // The import knows no country of the invented names, so any other point would be judged too.
    const data = syntheticTree({
      ...{ depth: 6, spineLength: 60 },
      ...{ placeOutOfItsTime: true, placesWithoutCoordinatesRate: 1 },
    })
    const path = await files.write(syntheticImportDocument(data))
    const tree = await TreeFactory.create()

    const packed = await run(TreePack, [path, `--out=${join(files.folder, 'b.tree.json.gz')}`])
    const imported = await run(ImportTree, [tree.slug, path])

    for (const { exitCode, output } of [packed, imported]) {
      assert.equal(exitCode, 0)
      assert.match(output, /events out of the time of their country: 1(?!\d)/)
      assert.notInclude(output, 'Zandrobar')
    }
  })

  test('test_import_and_pack_print_the_person_details_as_counts', async ({ assert }) => {
    const data = syntheticTree({ titledRate: 1, occupationRate: 1, otherNameRate: 1 })
    const document = syntheticImportDocument(data)
    const secret = { type: 'data:,Secretia', value: 'Secretia' }
    document.persons[0].facts!.push(secret, { ...secret, type: 'http://example.com/LifeSketch' })
    const path = await files.write({ ...document, complete: false })
    const tree = await TreeFactory.create()

    const packed = await run(TreePack, [path, `--out=${join(files.folder, 'a.tree.json.gz')}`])
    const imported = await run(ImportTree, [tree.slug, path])

    for (const { exitCode, output } of [packed, imported]) {
      assert.equal(exitCode, 0)
      assert.include(output, 'persons with a title: 300')
      assert.include(output, 'persons with an occupation: 300')
      assert.include(output, 'persons with other names: 300')
      assert.include(output, 'dropped facts: custom 1, LifeSketch 1')
      assert.include(output, 'not complete')
      const { titles, occupations, otherNames } = data.persons[0]
      for (const text of ['Secretia', ...titles!, ...occupations!, ...otherNames!]) {
        assert.notInclude(output, text)
      }
    }
    const { warningsJson } = await TreeImport.query().firstOrFail()
    assert.deepEqual(JSON.parse(warningsJson), { counts: {}, warnings: [] })
  })

  test('test_tree_list_marks_trees_that_need_a_fresh_import', async ({ assert }) => {
    const [stale, fresh, empty] = await TreeFactory.createMany(3)
    await files.import(stale, syntheticTree())
    await TreeImport.query().update({ parser_version: PARSER_VERSION - 1 })
    await files.import(fresh, syntheticTree())

    const { exitCode, output } = await run(TreeList, [])

    assert.equal(exitCode, 0)
    const lineOf = ({ slug }: Tree) =>
      output.split('\n').find((line) => line.split(/[\s|]+/).includes(slug))
    assert.include(lineOf(stale), 'import again')
    for (const tree of [fresh, empty]) {
      assert.isDefined(lineOf(tree))
      assert.notInclude(lineOf(tree), 'import again')
    }
  })

  test('test_policy_turns_the_portraits_of_the_living_on_and_off_alone', async ({ assert }) => {
    const tree = await TreeFactory.create()
    await files.import(tree, syntheticTree())
    // Nothing is published, so an import that an older parser read is no obstacle.
    await TreeImport.query().update({ parser_version: PARSER_VERSION - 1 })
    const served = tree.currentSnapshotId

    for (const [value, isShown] of [
      ['shown', true],
      ['shown', true],
      ['hidden', false],
    ] as const) {
      const { exitCode, output } = await run(TreePolicy, [tree.slug, `--living-portraits=${value}`])

      assert.equal(exitCode, 0)
      assert.include(output, `living persons: name_only, portraits ${value}`)
      assert.include(output, `Policy of ${tree.slug} saved. Serving version 1.`)
      assert.lengthOf(output.split('\n'), 2)
      await tree.refresh()
      assert.strictEqual(tree.livingPortraitsShown, isShown)
      assert.equal(tree.livingPolicy, 'name_only')
      assert.equal(tree.currentSnapshotId, served)
      assert.lengthOf(await Snapshot.all(), 1)
      const list = await run(TreeList, [])
      assert.include(list.output, `name_only, portraits ${value}`)
    }
  })

  test('test_policy_takes_the_portraits_of_the_living_with_the_other_flags', async ({ assert }) => {
    const tree = await TreeFactory.apply('hidden').create()
    const flags = ['--living=name_only', '--living-portraits=shown', '--legend-cutoff=1600']

    const empty = await run(TreePolicy, [tree.slug, ...flags])
    assert.include(empty.output, 'living persons: name_only, portraits shown')
    assert.include(empty.output, 'It has no snapshot yet')
    await files.import(await tree.refresh(), syntheticTree())
    const cutoff = await run(TreePolicy, [tree.slug, '--legend-cutoff=1700'])

    assert.include(cutoff.output, 'Serving version 2')
    await tree.refresh()
    assert.equal(tree.livingPolicy, 'name_only')
    assert.equal(tree.legendCutoffYear, 1700)
    assert.isTrue(tree.livingPortraitsShown)
  })

  test('test_policy_warns_when_the_policy_leaves_the_portrait_setting_without_effect: {$self}')
    .with(['full', 'hidden'] as const)
    .run(async ({ assert }, policy) => {
      const tree = await TreeFactory.apply(policy).create()
      await files.import(tree, syntheticTree())
      const [useless, useful] = policy === 'full' ? ['hidden', 'shown'] : ['shown', 'hidden']

      const warned = await run(TreePolicy, [tree.slug, `--living-portraits=${useless}`])
      const quiet = await run(TreePolicy, [tree.slug, `--living-portraits=${useful}`])

      assert.equal(warned.exitCode, 0)
      for (const { output } of [warned, quiet]) {
        assert.include(output, `living persons: ${policy}, portraits ${useful}`)
      }
      assert.include(warned.output, `has no effect while what is served is ${policy}`)
      assert.notInclude(quiet.output, 'has no effect')
    })

  test('test_policy_refuses_{code}')
    .with([
      { code: 'E_INVALID_LIVING_PORTRAITS', argv: ['--living=full', '--living-portraits=yes'] },
      { code: 'E_INVALID_LIVING_POLICY', argv: ['--living=all', '--living-portraits=shown'] },
      { code: 'E_INVALID_LEGEND_CUTOFF', argv: ['--legend-cutoff=0', '--living-portraits=shown'] },
      { code: 'E_INVALID_POLICY_OPTIONS', argv: [] },
    ])
    .run(async ({ assert }, { code, argv }) => {
      const tree = await TreeFactory.create()

      const { exitCode, output } = await run(TreePolicy, [tree.slug, ...argv])

      assert.equal(exitCode, 1)
      assert.include(output, code)
      await tree.refresh()
      assert.isFalse(tree.livingPortraitsShown)
      assert.equal(tree.livingPolicy, 'name_only')
    })

  test('test_a_policy_that_cannot_be_published_leaves_the_portrait_setting_alone', async ({
    assert,
  }) => {
    const tree = await TreeFactory.create()
    await files.import(tree, syntheticTree())
    await TreeImport.query().update({ parser_version: PARSER_VERSION - 1 })

    const { exitCode, output } = await run(TreePolicy, [
      tree.slug,
      '--living=full',
      '--living-portraits=shown',
    ])

    assert.equal(exitCode, 1)
    assert.include(output, 'E_OUTDATED_IMPORT')
    await tree.refresh()
    assert.isFalse(tree.livingPortraitsShown)
  })

  test('test_policy_changes_the_portraits_of_the_living_in_one_tree_only: {$self}')
    .with([[], ['--legend-cutoff=1600']])
    .run(async ({ assert }, others) => {
      const [tree, neighbour] = await TreeFactory.createMany(2)
      for (const each of [tree, neighbour]) await files.import(each, syntheticTree())
      const settings = async () => {
        for (const each of [tree, neighbour]) await each.refresh()
        return [tree.livingPortraitsShown, neighbour.livingPortraitsShown]
      }
      const choose = async ({ slug }: Tree, value: string) => {
        const argv = [slug, `--living-portraits=${value}`, ...others]
        const { exitCode } = await run(TreePolicy, argv)
        assert.equal(exitCode, 0)
      }

      await choose(tree, 'shown')
      assert.deepEqual(await settings(), [true, false])

      await choose(neighbour, 'shown')
      await choose(tree, 'hidden')
      assert.deepEqual(await settings(), [false, true])
    })

  test('test_hiding_the_portraits_wins_over_a_command_that_showed_them_meanwhile: {$self}')
    .with([[], ['--legend-cutoff=1600']])
    .run(async ({ assert, cleanup }, others) => {
      const tree = await TreeFactory.create()
      await files.import(tree, syntheticTree())
      // Read as hidden already, and shown by another command right after.
      class Overtaken extends TreeRegistry {
        override async require(slug: string) {
          const read = await super.require(slug)
          assert.isFalse(read.livingPortraitsShown)
          await db.from('trees').where('id', read.id).update({ living_portraits_shown: true })
          return read
        }
      }
      app.container.swap(
        TreeRegistry,
        () =>
          new Overtaken(
            new GrantRegistry(new Clock()),
            new Clock(),
            new InvitationRegistry(new Clock())
          )
      )
      cleanup(() => app.container.restore(TreeRegistry))

      const { exitCode } = await run(TreePolicy, [
        tree.slug,
        '--living-portraits=hidden',
        ...others,
      ])

      assert.equal(exitCode, 0)
      await tree.refresh()
      assert.isFalse(tree.livingPortraitsShown)
    })

  test('test_a_change_of_the_living_policy_keeps_the_portrait_setting: {$self}')
    .with([true, false])
    .run(async ({ assert }, livingPortraitsShown) => {
      const tree = await TreeFactory.merge({ livingPortraitsShown }).create()
      await files.import(tree, syntheticTree())

      for (const policy of ['full', 'hidden', 'name_only']) {
        const { exitCode } = await run(TreePolicy, [tree.slug, `--living=${policy}`])
        assert.equal(exitCode, 0)
        await tree.refresh()
        assert.equal(tree.livingPolicy, policy)
        assert.strictEqual(tree.livingPortraitsShown, livingPortraitsShown)
      }
    })

  /** Its policy is `full` and it serves version 1, made under `hidden`. */
  async function rolledBackToHidden(): Promise<Tree> {
    const tree = await TreeFactory.apply('hidden').create()
    await files.import(tree, syntheticTree())
    for (const [command, ...flags] of [[TreePolicy, '--living=full'], [TreeRollback]] as const) {
      const { exitCode } = await run(command, [tree.slug, ...flags])
      if (exitCode !== 0) throw new Error('the tree was not rolled back')
    }
    return tree.refresh()
  }

  test('test_after_a_rollback_the_portraits_are_reported_by_the_snapshot_that_is_served', async ({
    assert,
  }) => {
    const tree = await rolledBackToHidden()

    const { output } = await run(TreePolicy, [tree.slug, '--living-portraits=shown'])
    const list = await run(TreeList, [])

    assert.include(output, 'living persons: full, portraits hidden')
    assert.include(output, 'has no effect while what is served is hidden')
    assert.include(output, 'Serving version 1')
    assert.include(list.output, 'full, portraits hidden')
  })

  test('test_a_cutoff_alone_never_undoes_a_stricter_rollback: {$self}')
    .with([[], ['--living-portraits=shown']])
    .run(async ({ assert }, others) => {
      const tree = await rolledBackToHidden()
      const rows = async () => [
        await db.from('trees').where('id', tree.id),
        await db.from('imports').where('tree_id', tree.id),
        await db.from('snapshots').where('tree_id', tree.id),
      ]
      const before = await rows()

      const { exitCode, output } = await run(TreePolicy, [
        tree.slug,
        '--legend-cutoff=1600',
        ...others,
      ])

      assert.equal(exitCode, 1)
      assert.include(output, 'E_STRICTER_SNAPSHOT_SERVED')
      assert.include(output, '--living')
      assert.deepEqual(await rows(), before)
    })

  test('test_a_cutoff_alone_keeps_a_policy_that_is_the_one_served: {$self}')
    .with(['full', 'hidden'] as const)
    .run(async ({ assert }, policy) => {
      const tree = await TreeFactory.apply(policy).create()
      await files.import(tree, syntheticTree())

      const { exitCode, output } = await run(TreePolicy, [tree.slug, '--legend-cutoff=1600'])

      assert.equal(exitCode, 0)
      assert.include(output, 'Serving version 2')
      await tree.refresh()
      assert.equal(tree.legendCutoffYear, 1600)
      const { livingPolicy } = await Snapshot.findOrFail(tree.currentSnapshotId)
      assert.equal(livingPolicy, policy)
    })

  test('test_after_a_stricter_rollback_an_explicit_living_policy_is_published: {$self}')
    .with(['full', 'name_only', 'hidden'] as const)
    .run(async ({ assert }, policy) => {
      const tree = await rolledBackToHidden()

      const { exitCode, output } = await run(TreePolicy, [
        tree.slug,
        `--living=${policy}`,
        '--legend-cutoff=1600',
      ])

      assert.equal(exitCode, 0)
      assert.include(output, 'Serving version 3')
      await tree.refresh()
      assert.equal(tree.legendCutoffYear, 1600)
      const { livingPolicy } = await Snapshot.findOrFail(tree.currentSnapshotId)
      assert.equal(livingPolicy, policy)
    })

  test('test_an_unknown_policy_or_tree_fails', async ({ assert }) => {
    const { slug } = await TreeFactory.create()

    const policy = await run(TreePolicy, [slug, '--living=everything'])
    const tree = await run(TreeRollback, ['nobody'])

    assert.equal(policy.exitCode, 1)
    assert.include(policy.output, 'E_INVALID_LIVING_POLICY')
    assert.equal(tree.exitCode, 1)
    assert.include(tree.output, 'E_UNKNOWN_TREE')
  })

  test('test_pack_writes_a_file_only_its_owner_can_read', async ({ assert }) => {
    const out = join(files.folder, 'family.tree.json.gz')

    const { exitCode, output } = await run(TreePack, [
      await files.export(syntheticTree()),
      `--out=${out}`,
    ])

    assert.equal(exitCode, 0)
    assert.include(output, 'Packed 300 persons')
    const { mode } = await stat(out)
    assert.equal(mode & 0o777, 0o600)
    assert.isUndefined(TreePack.options.startApp)
  })

  test('test_pack_runs_without_any_environment', async ({ assert }) => {
    const out = join(files.folder, 'family.tree.json.gz')
    const path = await files.export(syntheticTree())

    const { status, stderr } = spawnSync(
      process.execPath,
      ['ace.js', 'tree:pack', path, `--out=${out}`],
      { cwd: app.makePath(), env: { PATH: process.env.PATH }, encoding: 'utf8' }
    )

    assert.equal(status, 0, stderr)
    assert.isTrue(existsSync(out))
  })

  test('test_commands_and_logs_never_print_person_names', async ({ assert }) => {
    const data: TreeData = syntheticTree({ cycles: 2 })
    const document = syntheticImportDocument(data)
    const tree = await TreeFactory.merge({ name: 'Plain' }).create()
    const text = JSON.stringify(document)
    const broken = await files.write(new TextEncoder().encode(text.slice(0, 700)), '.json')
    const unquoted = await files.write(new TextEncoder().encode('[Zelpha Glimworth]'), '.json')
    const duplicated = await files.write({
      ...document,
      persons: [...document.persons, document.persons[0], null],
    })
    const out = join(files.folder, 'names.tree.json.gz')
    const secrets = [
      ...new Set(data.persons.flatMap(({ givenName, surname }) => [givenName, surname])),
      ...data.places.map(({ name }) => name),
    ]
    assert.isTrue(secrets.every((secret) => text.includes(secret)))

    const outputs = [
      await run(ImportTree, [tree.slug, await files.export(data)]),
      await run(ImportTree, [tree.slug, duplicated]),
      await run(ImportTree, [tree.slug, broken]),
      await run(ImportTree, [tree.slug, unquoted]),
      await run(TreePack, [duplicated, `--out=${out}`]),
      await run(TreePack, [unquoted, `--out=${out}`]),
      await run(TreePolicy, [tree.slug, '--living=full']),
      await run(TreePolicy, [tree.slug, '--living-portraits=shown']),
      await run(TreeRollback, [tree.slug]),
      await run(TreeList, []),
    ]

    assert.deepEqual(
      outputs.map(({ exitCode }) => exitCode),
      [0, 0, 1, 1, 0, 1, 0, 0, 0, 0]
    )
    assert.isTrue(existsSync(out))
    const lines: string[] = outputs.map(({ output }) => output)
    assert.isTrue(lines.every((line) => line.length > 0))

    const destination = new Writable({
      write(chunk, _encoding, done) {
        lines.push(String(chunk))
        done()
      },
    })
    const logger = new Logger({ enabled: true, level: 'info', redact: LOG_REDACTION, destination })
    const [person] = data.persons
    logger.info(person, 'person')
    logger.info({ person }, 'nested person')
    logger.info({ persons: [person], tree: { persons: [person] } }, 'persons')
    logger.info({ body: { passphrase: PASSPHRASE }, passphrase: PASSPHRASE }, 'passphrase')
    logger.info({ request: { body: { passphrase: PASSPHRASE } } }, 'request')
    logger.info(
      { err: Object.assign(new Error('x'), { body: PASSPHRASE, bindings: [PASSPHRASE] }) },
      'x'
    )

    const printed = lines.join('\n')
    for (const secret of [...secrets, PASSPHRASE]) assert.notInclude(printed, secret)
  })

  test('test_an_unexpected_failure_is_reported_without_its_message', async ({ assert }) => {
    const { slug } = await TreeFactory.create()
    const { findBy } = Tree
    Tree.findBy = () => Promise.reject(new RangeError('Zelpha Glimworth is out of range'))
    try {
      const { exitCode, output } = await run(TreeRollback, [slug])

      assert.equal(exitCode, 1)
      assert.include(output, 'Unexpected RangeError')
      assert.notInclude(output, 'Zelpha')
    } finally {
      Tree.findBy = findBy
    }
  })
})
