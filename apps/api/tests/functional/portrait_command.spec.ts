import { test } from '@japa/runner'
import {
  lstat,
  mkdir,
  readdir,
  readFile,
  rename,
  stat,
  symlink,
  unlink,
  writeFile,
} from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import ace from '@adonisjs/core/services/ace'
import app from '@adonisjs/core/services/app'
import db from '@adonisjs/lucid/services/db'
import { smallTree } from '@monkiroots/shared/testing'
import TreeList from '#commands/tree_list'
import TreePortraits from '#commands/tree_portraits'
import { TreeFactory } from '#database/factories/tree_factory'
import { portraitFileName } from '#domain/portrait_file_name'
import Portrait from '#models/portrait'
import Tree from '#models/tree'
import { sha256Of } from '#services/payload_compression'
import { PortraitFiles } from '#services/portrait_files'
import env from '#start/env'
import { PortraitFolder } from '#tests/support/portrait_folder'
import { portraitPack, tarArchive } from '#tests/support/tar_archive'
import { TreeFiles } from '#tests/support/tree_files'
import { extendedWebp, JPEG, losslessWebp, webpChunk } from '#tests/support/webp_image'

const [RED, GREEN, BLUE] = [1, 2, 3].map((seed) => losslessWebp({ width: 10 * seed, seed }))
const fileOf = (bytes: Buffer) => portraitFileName(sha256Of(bytes))

test.group('Portrait command', (group) => {
  let files: TreeFiles
  let folder: PortraitFolder
  let tree: Tree

  group.each.setup(async () => {
    ace.ui.switchMode('raw')
    files = await TreeFiles.create()
    folder = await PortraitFolder.create()
    tree = await TreeFactory.merge({ rootPersonId: 'zelpha' }).create()
    await files.import(tree, smallTree({ zelpha: { father: 'quimbo', mother: 'brisella' } }))
    return async () => {
      ace.ui.switchMode('normal')
      await files.remove()
      await folder.remove()
    }
  })

  async function run(command: any, argv: string[]) {
    ace.ui.logger.flushLogs()
    const instance: any = await ace.create(command, argv)
    await instance.exec()
    const lines = ace.ui.logger.getLogs().map(({ message }) => message)
    return { exitCode: instance.exitCode ?? 0, output: lines.join('\n') }
  }

  async function load(pack: Buffer, ...options: string[]) {
    return run(TreePortraits, [tree.slug, await files.write(pack, '.tar'), ...options])
  }

  /** Who has which image, as the database says. */
  async function stored(): Promise<Record<string, string>> {
    const rows = await Portrait.query().where('tree_id', tree.id).orderBy('person_id')
    return Object.fromEntries(rows.map(({ personId, sha256 }) => [personId, sha256]))
  }

  const hashes = (images: Record<string, Buffer>) =>
    Object.fromEntries(Object.entries(images).map(([id, bytes]) => [id, sha256Of(bytes)]))

  test('test_a_pack_stores_each_portrait_once_by_its_content', async ({ assert }) => {
    const { exitCode, output } = await load(
      portraitPack({ zelpha: RED, quimbo: RED, brisella: GREEN })
    )

    assert.equal(exitCode, 0, output)
    assert.include(output, 'stored: 3')
    assert.include(output, 'replaced: 0')
    assert.include(output, 'unchanged: 0')
    assert.include(output, 'skipped, not in the import: 0')
    assert.include(output, 'removed: 0')
    assert.include(output, `bytes stored: ${2 * RED.length + GREEN.length}`)
    assert.deepEqual(await stored(), hashes({ brisella: GREEN, quimbo: RED, zelpha: RED }))
    assert.deepEqual(await folder.namesOf(tree), [fileOf(RED), fileOf(GREEN)].sort())
    const row = await Portrait.findByOrFail('person_id', 'brisella')
    assert.deepInclude(row.serialize(), { bytes: GREEN.length, width: 20, height: 1 })
    assert.isTrue(row.createdAt.isValid)
    const { mode } = await stat(join(folder.path, String(tree.id), fileOf(RED)))
    assert.equal(mode & 0o777, 0o600)

    const again = await load(portraitPack({ zelpha: RED, quimbo: RED, brisella: GREEN }))
    assert.include(again.output, 'unchanged: 3')
    assert.include(again.output, 'bytes stored: 0')
  })

  test('test_portraits_live_next_to_the_database', async ({ assert }) => {
    await folder.remove()

    const configured = app.config.get('portraits.folder')

    const database = env.get('DB_PATH')
    assert.equal(configured, join(dirname(database), 'portraits', basename(database)))
  })

  const EXIF = extendedWebp({ after: [webpChunk('EXIF', Buffer.from('Vexmouth'))] })
  const BAD_IMAGES = [
    { name: 'test_a_jpeg_named_webp_is_refused', bytes: JPEG, rule: 'not a WebP' },
    { name: 'test_an_image_with_exif_is_refused', bytes: EXIF, rule: 'EXIF' },
    {
      name: 'test_an_animated_image_is_refused',
      bytes: extendedWebp({ flags: 0x02 }),
      rule: 'animated',
    },
    {
      name: 'test_a_pack_with_one_bad_image_changes_nothing',
      bytes: losslessWebp({ height: 1025 }),
      rule: '1024 pixels',
    },
  ]
  for (const { name, bytes, rule } of BAD_IMAGES) {
    test(name, async ({ assert }) => {
      await load(portraitPack({ zelpha: RED }))
      const before = await stored()

      const { exitCode, output } = await load(
        portraitPack({ zelpha: BLUE, quimbo: GREEN, brisella: bytes }),
        '--prune'
      )

      assert.equal(exitCode, 1)
      assert.include(output, 'E_INVALID_PORTRAIT_PACK')
      assert.include(output, 'entry 3')
      assert.include(output, rule)
      assert.deepEqual(await stored(), before)
      assert.deepEqual(await folder.namesOf(tree), [fileOf(RED)])
    })
  }

  test('test_a_truncated_pack_is_refused', async ({ assert }) => {
    const { exitCode, output } = await load(portraitPack({ zelpha: RED }).subarray(0, -1024))

    assert.equal(exitCode, 1)
    assert.include(output, 'cut short')
    assert.deepEqual(await stored(), {})
    assert.deepEqual(await folder.namesOf(tree), [])
  })

  test('test_an_error_about_a_pack_names_no_person', async ({ assert }) => {
    const zelpha = { name: 'zelpha.webp', bytes: RED }
    const packs = [
      tarArchive([{ name: 'zelpha.webp', bytes: JPEG }]),
      tarArchive([zelpha, zelpha]),
      tarArchive([{ name: '../zelpha.webp', bytes: RED }]),
      tarArchive([{ name: 'zelpha.webp', type: '5' }]),
      tarArchive([{ name: 'zelpha.webp', bytes: RED, checksum: 3 }]),
      tarArchive([zelpha], 1),
    ]
    const outputs = []
    for (const pack of packs) outputs.push(await load(pack))
    outputs.push(await run(TreePortraits, [tree.slug, join(files.folder, 'zelpha.tar')]))
    outputs.push(await run(TreePortraits, [tree.slug, files.folder]))

    for (const { exitCode, output } of outputs) {
      assert.equal(exitCode, 1)
      assert.match(output, /E_INVALID_PORTRAIT_PACK|E_UNREADABLE_FILE/)
      assert.notInclude(output, 'zelpha')
    }
    const fine = await load(portraitPack({ zelpha: RED, nobody: RED }))
    assert.equal(fine.exitCode, 0)
    assert.notMatch(fine.output, /zelpha|nobody/)
  })

  test('test_merging_keeps_the_portraits_not_in_the_pack', async ({ assert }) => {
    await load(portraitPack({ zelpha: RED, quimbo: GREEN }))

    const { output } = await load(portraitPack({ quimbo: BLUE, brisella: RED }))

    assert.include(output, 'stored: 1')
    assert.include(output, 'replaced: 1')
    assert.include(output, 'removed: 0')
    assert.deepEqual(await stored(), hashes({ brisella: RED, quimbo: BLUE, zelpha: RED }))
    assert.deepEqual(await folder.namesOf(tree), [fileOf(RED), fileOf(BLUE)].sort())
  })

  test('test_pruning_removes_them_and_their_files', async ({ assert }) => {
    await load(portraitPack({ zelpha: RED, quimbo: GREEN }))

    const { output } = await load(portraitPack({ zelpha: RED, brisella: BLUE }), '--prune')

    assert.include(output, 'removed: 1')
    assert.deepEqual(await stored(), hashes({ brisella: BLUE, zelpha: RED }))
    assert.deepEqual(await folder.namesOf(tree), [fileOf(RED), fileOf(BLUE)].sort())
  })

  test('test_a_portrait_of_a_person_outside_the_import_is_skipped', async ({ assert }) => {
    const { exitCode, output } = await load(portraitPack({ stranger: GREEN, zelpha: RED }))

    assert.equal(exitCode, 0)
    assert.include(output, 'stored: 1')
    assert.include(output, 'skipped, not in the import: 1')
    assert.deepEqual(await stored(), hashes({ zelpha: RED }))
    assert.deepEqual(await folder.namesOf(tree), [fileOf(RED)])
  })

  test('test_clearing_removes_every_portrait_of_that_tree_only', async ({ assert }) => {
    const other = await TreeFactory.merge({ rootPersonId: 'zelpha' }).create()
    await files.import(other, smallTree({ zelpha: {} }))
    await load(portraitPack({ zelpha: RED, quimbo: GREEN }))
    const pack = await files.write(portraitPack({ zelpha: RED }), '.tar')
    await run(TreePortraits, [other.slug, pack])

    const { exitCode, output } = await run(TreePortraits, [tree.slug, '--clear'])

    assert.equal(exitCode, 0)
    assert.include(output, 'removed: 2')
    assert.deepEqual(await stored(), {})
    assert.deepEqual(await folder.namesOf(tree), [])
    assert.deepEqual(await folder.namesOf(other), [fileOf(RED)])
  })

  test('test_options_that_do_not_go_together_are_refused', async ({ assert }) => {
    await load(portraitPack({ zelpha: RED }))
    const pack = await files.write(portraitPack({ zelpha: GREEN }), '.tar')

    for (const argv of [[], ['--prune'], [pack, '--clear'], ['--clear', '--prune']]) {
      const { exitCode, output } = await run(TreePortraits, [tree.slug, ...argv])
      assert.equal(exitCode, 1)
      assert.include(output, 'E_INVALID_PORTRAIT_OPTIONS')
    }
    assert.deepEqual(await stored(), hashes({ zelpha: RED }))
  })

  test('test_a_tree_without_an_import_takes_no_portraits', async ({ assert }) => {
    const empty = await TreeFactory.create()
    const pack = await files.write(portraitPack({ zelpha: RED }), '.tar')

    const { exitCode, output } = await run(TreePortraits, [empty.slug, pack])

    assert.equal(exitCode, 1)
    assert.include(output, 'E_NOTHING_IMPORTED')
  })

  test('test_a_person_whose_id_cannot_name_a_portrait_is_only_counted', async ({ assert }) => {
    await files.import(tree, smallTree({ zelpha: { father: 'folder/quimbo' } }))

    const { exitCode, output } = await load(portraitPack({ zelpha: RED }))

    assert.equal(exitCode, 0)
    assert.include(output, 'persons whose id cannot name a portrait: 1')
    assert.notInclude(output, 'quimbo')
  })

  test('test_loading_again_brings_a_lost_file_back', async ({ assert }) => {
    await load(portraitPack({ zelpha: RED }))
    await unlink(join(folder.path, String(tree.id), fileOf(RED)))

    const { output } = await load(portraitPack({ zelpha: RED }))

    assert.include(output, 'unchanged: 0')
    assert.include(output, 'repaired: 1')
    assert.deepEqual(await folder.namesOf(tree), [fileOf(RED)])
  })

  test('test_a_tree_that_changes_during_a_load_keeps_its_portraits', async ({
    assert,
    cleanup,
  }) => {
    await load(portraitPack({ zelpha: RED }))
    const { id } = tree
    class Interrupted extends PortraitFiles {
      override async stage(...args: Parameters<PortraitFiles['stage']>) {
        await Tree.query().where('id', id).update({ living_policy: 'hidden' })
        return super.stage(...args)
      }
    }
    app.container.swap(PortraitFiles, () => new Interrupted())
    cleanup(() => app.container.restore(PortraitFiles))

    const { exitCode, output } = await load(portraitPack({ zelpha: GREEN }))

    assert.equal(exitCode, 1)
    assert.include(output, 'E_TREE_CHANGED')
    assert.deepEqual(await stored(), hashes({ zelpha: RED }))
    assert.deepEqual(await folder.namesOf(tree), [fileOf(RED)])
  })

  test('test_loading_again_repairs_a_damaged_file_of_the_right_size', async ({ assert }) => {
    await load(portraitPack({ zelpha: RED, quimbo: GREEN }))
    const path = join(folder.path, String(tree.id), fileOf(RED))
    await writeFile(path, Buffer.alloc(RED.length))

    const { output } = await load(portraitPack({ zelpha: RED, quimbo: GREEN }))

    assert.include(output, 'unchanged: 1')
    assert.include(output, 'repaired: 1')
    assert.isTrue(RED.equals(await readFile(path)))
  })

  /** What a load that was killed a moment ago leaves behind. */
  const abandon = () =>
    new PortraitFiles().stage(
      tree.id,
      { sha256: sha256Of(BLUE), bytes: BLUE },
      { startedAt: new Date(), id: 'ab12' }
    )

  test('test_clearing_leaves_no_file_of_the_tree_behind', async ({ assert }) => {
    await load(portraitPack({ zelpha: RED }))
    await abandon()

    const { output } = await run(TreePortraits, [tree.slug, '--clear'])

    assert.include(output, 'removed: 1')
    assert.include(output, 'files deleted: 2')
    assert.notInclude(output, 'not ours')
    assert.deepEqual(await folder.namesOf(tree), [])
  })

  test('test_what_the_store_did_not_write_survives: {$self}')
    .with(['--clear', '--prune'])
    .run(async ({ assert }, option) => {
      await load(portraitPack({ zelpha: RED, quimbo: GREEN }))
      const inside = join(folder.path, String(tree.id))
      const target = join(folder.path, 'photo.webp')
      await writeFile(target, BLUE)
      await writeFile(join(inside, 'notes.txt'), 'mine')
      await mkdir(join(inside, 'album'))
      await writeFile(join(inside, 'album', fileOf(RED)), RED)
      // A link is not ours either, even with a name of ours. Nor is a folder.
      await symlink(target, join(inside, fileOf(BLUE)))
      const folderName = `${'f'.repeat(64)}.webp`
      await mkdir(join(inside, folderName))
      const foreign = ['album', fileOf(BLUE), folderName, 'notes.txt']

      const { exitCode, output } =
        option === '--clear'
          ? await run(TreePortraits, [tree.slug, option])
          : await load(portraitPack({ zelpha: RED }), option)

      assert.equal(exitCode, 0)
      assert.include(output, 'not ours, left alone: 4')
      assert.notMatch(output, /album|notes|webp/)
      if (option === '--clear') assert.include(output, 'files deleted: 2')
      const ours = option === '--clear' ? [] : [fileOf(RED)]
      assert.sameMembers(await folder.namesOf(tree), [...foreign, ...ours])
      assert.deepEqual(await readdir(join(inside, 'album')), [fileOf(RED)])
      assert.isTrue(BLUE.equals(await readFile(target)))
    })

  test('test_a_load_with_nothing_to_write_refuses_a_linked_folder_too', async ({ assert }) => {
    await load(portraitPack({ zelpha: RED }))
    const inside = join(folder.path, String(tree.id))
    const elsewhere = join(folder.path, 'elsewhere')
    await rename(inside, elsewhere)
    await symlink(elsewhere, inside)

    const { exitCode, output } = await load(portraitPack({ stranger: BLUE }), '--prune')

    assert.equal(exitCode, 1)
    assert.include(output, 'E_INVALID_PORTRAIT_FOLDER')
    assert.deepEqual(await stored(), hashes({ zelpha: RED }))
    assert.deepEqual(await readdir(elsewhere), [fileOf(RED)])
  })

  test('test_a_link_in_the_place_of_an_image_is_replaced_and_its_target_kept', async ({
    assert,
  }) => {
    await load(portraitPack({ zelpha: RED }))
    const path = join(folder.path, String(tree.id), fileOf(RED))
    const target = join(folder.path, 'photo.webp')
    await rename(path, target)
    await symlink(target, path)
    assert.isNull(await new PortraitFiles().read(tree.id, sha256Of(RED)))

    const { output } = await load(portraitPack({ zelpha: RED }))

    assert.include(output, 'repaired: 1')
    const stats = await lstat(path)
    assert.isTrue(stats.isFile())
    assert.isTrue(RED.equals(await readFile(target)))
  })

  test('test_a_folder_that_is_a_link_or_a_file_is_refused: {place} {command}')
    .with(
      ['link', 'dangling link', 'file'].flatMap((place) =>
        ['load', '--prune', '--clear'].map((command) => ({ place, command }))
      )
    )
    .run(async ({ assert }, { place, command }) => {
      await load(portraitPack({ zelpha: RED }))
      const inside = join(folder.path, String(tree.id))
      const elsewhere = join(folder.path, 'elsewhere')
      await rename(inside, elsewhere)
      await writeFile(join(elsewhere, fileOf(GREEN)), GREEN)
      if (place === 'file') await writeFile(inside, 'mine')
      else await symlink(place === 'link' ? elsewhere : join(folder.path, 'nowhere'), inside)

      const { exitCode, output } =
        command === '--clear'
          ? await run(TreePortraits, [tree.slug, command])
          : await load(portraitPack({ quimbo: BLUE }), ...(command === 'load' ? [] : [command]))

      assert.equal(exitCode, 1)
      assert.include(output, 'E_INVALID_PORTRAIT_FOLDER')
      assert.deepEqual(await stored(), hashes({ zelpha: RED }))
      assert.sameMembers(await readdir(elsewhere), [fileOf(RED), fileOf(GREEN)])
      assert.sameMembers(await readdir(folder.path), ['elsewhere', String(tree.id)])
      // Nor is anything served from there.
      assert.isNull(await new PortraitFiles().read(tree.id, sha256Of(RED)))
    })

  test('test_only_pruning_removes_what_a_recent_load_left_behind', async ({ assert }) => {
    const partial = await abandon()

    await load(portraitPack({ zelpha: RED }))
    assert.deepEqual(await folder.namesOf(tree), [partial, fileOf(RED)])

    await load(portraitPack({ zelpha: RED }), '--prune')
    assert.deepEqual(await folder.namesOf(tree), [fileOf(RED)])
  })

  /** Runs `load` with files that behave as a test wants. */
  async function loadWith(changed: PortraitFiles, pack: Buffer, ...options: string[]) {
    app.container.swap(PortraitFiles, () => changed)
    try {
      return await load(pack, ...options)
    } finally {
      app.container.restore(PortraitFiles)
    }
  }

  test('test_a_load_whose_files_are_cleared_meanwhile_fails_cleanly', async ({ assert }) => {
    const { id } = tree
    class Cleared extends PortraitFiles {
      override async stage(...args: Parameters<PortraitFiles['stage']>) {
        const name = await super.stage(...args)
        await this.clear(id)
        return name
      }
    }

    const { exitCode, output } = await loadWith(new Cleared(), portraitPack({ zelpha: RED }))

    assert.equal(exitCode, 1)
    assert.include(output, 'E_TREE_CHANGED')
    assert.deepEqual(await stored(), {})
    assert.deepEqual(await folder.namesOf(tree), [])
  })

  test('test_a_load_that_runs_inside_another_leaves_whole_portraits', async ({ assert }) => {
    let isFirst = true
    let inner: Awaited<ReturnType<typeof load>> | undefined
    class Interrupted extends PortraitFiles {
      override async stage(...args: Parameters<PortraitFiles['stage']>) {
        const name = await super.stage(...args)
        if (isFirst) {
          isFirst = false
          inner = await load(portraitPack({ zelpha: GREEN, quimbo: GREEN }))
        }
        return name
      }
    }

    const outer = await loadWith(new Interrupted(), portraitPack({ zelpha: RED }))

    assert.equal(inner?.exitCode, 0)
    assert.equal(outer.exitCode, 0)
    // The one that ends last wins, and each row has its file.
    assert.deepEqual(await stored(), hashes({ zelpha: RED, quimbo: GREEN }))
    assert.sameMembers(await folder.namesOf(tree), [fileOf(RED), fileOf(GREEN)])
  })

  test('test_a_file_found_at_first_and_deleted_meanwhile_stops_the_load', async ({ assert }) => {
    await load(portraitPack({ zelpha: RED }))
    const { id } = tree
    class Swept extends PortraitFiles {
      override async stage(...args: Parameters<PortraitFiles['stage']>) {
        await this.discard(id, [fileOf(RED)])
        return super.stage(...args)
      }
    }

    const pack = portraitPack({ zelpha: RED, quimbo: GREEN })
    const { exitCode, output } = await loadWith(new Swept(), pack)

    assert.equal(exitCode, 1)
    assert.include(output, 'E_TREE_CHANGED')
    assert.deepEqual(await stored(), hashes({ zelpha: RED }))
  })

  test('test_a_load_that_fails_after_placing_its_files_removes_them', async ({ assert }) => {
    await load(portraitPack({ zelpha: RED }))
    class Failing extends PortraitFiles {
      override async accept(...args: Parameters<PortraitFiles['accept']>): Promise<boolean> {
        await super.accept(...args)
        throw new Error('The volume went away')
      }
    }

    const { exitCode } = await loadWith(new Failing(), portraitPack({ zelpha: GREEN }))

    assert.equal(exitCode, 1)
    assert.deepEqual(await stored(), hashes({ zelpha: RED }))
    assert.deepEqual(await folder.namesOf(tree), [fileOf(RED)])
  })

  test('test_the_files_are_swept_under_the_write_lock', async ({ assert }) => {
    // SQLite gives that lock to the first write of a transaction, so it goes
    // before the hashes are read.
    const statements: string[] = []
    const client = db.connection().getWriteClient()
    const listen = ({ sql }: { sql: string }) => statements.push(sql)
    client.on('query', listen)
    try {
      await load(portraitPack({ zelpha: RED }))
    } finally {
      client.off('query', listen)
    }

    const inserted = statements.findIndex((sql) => sql.startsWith('insert into `portraits`'))
    const swept = statements.slice(inserted + 1).filter((sql) => /`(trees|portraits)`/.test(sql))
    assert.isAbove(inserted, 0)
    assert.lengthOf(swept, 2)
    assert.match(swept[0], /^update `trees`/)
    assert.match(swept[1], /^select .* from `portraits`/)
  })

  test('test_a_new_import_keeps_the_portraits', async ({ assert }) => {
    await load(portraitPack({ zelpha: RED, quimbo: GREEN }))

    await files.import(tree, smallTree({ zelpha: { mother: 'brisella' } }))

    assert.deepEqual(await stored(), hashes({ quimbo: GREEN, zelpha: RED }))
  })

  test('test_the_rows_go_with_their_tree', async ({ assert }) => {
    await load(portraitPack({ zelpha: RED }))

    await tree.delete()

    assert.deepEqual(await stored(), {})
  })

  test('test_tree_list_counts_the_portraits', async ({ assert }) => {
    await load(portraitPack({ zelpha: RED, quimbo: GREEN }))
    const empty = await TreeFactory.create()

    const { output } = await run(TreeList, [])

    const cellsOf = ({ slug }: Tree) =>
      output
        .split('\n')
        .map((line) => line.split('|').map((cell) => cell.trim()))
        .find((cells) => cells.includes(slug))!
    assert.equal(cellsOf(tree).at(-1), '2')
    assert.equal(cellsOf(empty).at(-1), '0')
  })
})
