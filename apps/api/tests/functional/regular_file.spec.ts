import { test } from '@japa/runner'
import { spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { mkdir, symlink } from 'node:fs/promises'
import { join } from 'node:path'
import { FileGrewError, readUpTo } from '#services/regular_file'
import { TreeSourceFile } from '#services/tree_source_file'
import { TreeFiles } from '#tests/support/tree_files'

const LIMITS = { maxCompressedBytes: 1000, maxBytes: 1000 }
const NOT_A_FILE = 'It is not a regular file'

test.group('Regular files', (group) => {
  let files: TreeFiles

  group.each.setup(async () => {
    files = await TreeFiles.create()
    return () => files.remove()
  })

  test('test_a_pipe_is_refused_with_and_without_somebody_writing', async ({ assert, cleanup }) => {
    const pipe = join(files.folder, 'pipe')
    assert.equal(spawnSync('mkfifo', [pipe]).status, 0)
    await assert.rejects(() => TreeSourceFile.read(pipe, LIMITS), NOT_A_FILE)

    const writer = spawn('sh', ['-c', 'exec cat /dev/zero > "$0"', pipe], { stdio: 'ignore' })
    const ended = once(writer, 'exit')
    cleanup(async () => {
      writer.kill('SIGKILL')
      await ended
    })
    await assert.rejects(() => TreeSourceFile.read(pipe, LIMITS), NOT_A_FILE)
  })

  test('test_a_device_and_a_folder_are_refused', async ({ assert }) => {
    const folder = join(files.folder, 'folder')
    await mkdir(folder)
    for (const path of ['/dev/zero', folder]) {
      await assert.rejects(() => TreeSourceFile.read(path, LIMITS), NOT_A_FILE)
    }
  })

  test('test_a_link_to_a_file_is_read', async ({ assert }) => {
    const link = join(files.folder, 'link')
    await symlink(await files.write({ fizz: 1 }, '.json'), link)
    const file = await TreeSourceFile.read(link, LIMITS)
    assert.deepEqual(await file.json(), { fizz: 1 })
  })

  test('test_a_file_of_the_very_limit_is_read', async ({ assert }) => {
    const text = `"${'x'.repeat(998)}"`
    const file = await TreeSourceFile.read(await files.write(Buffer.from(text), '.json'), LIMITS)
    assert.equal(await file.json(), 'x'.repeat(998))
  })

  test('test_nothing_is_read_past_the_size_a_file_had', async ({ assert }) => {
    let given = 0
    const endless = {
      read: async (_: Buffer, _at: number, length: number) => {
        const bytesRead = Math.min(length, 7)
        given += bytesRead
        return { bytesRead }
      },
    }
    await assert.rejects(() => readUpTo(endless as never, 100), FileGrewError)
    assert.equal(given, 101)
  })
})
