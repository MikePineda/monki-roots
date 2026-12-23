import { test } from '@japa/runner'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { readBuildInfo } from '#services/build_info'

test.group('Build info', (group) => {
  let dir: string

  group.each.setup(async () => {
    dir = await mkdtemp(join(tmpdir(), 'monkiroots-build-info-'))
    return () => rm(dir, { recursive: true, force: true })
  })

  const sources = (overrides: { versionFromEnv?: string; shaFromEnv?: string } = {}) => ({
    versionFile: join(dir, '.app-version'),
    shaFile: join(dir, '.git-sha'),
    packageFile: join(dir, 'package.json'),
    ...overrides,
  })

  test('test_build_info_reads_the_files_written_into_the_image', async ({ assert }) => {
    await writeFile(join(dir, '.app-version'), '1.4.2\n')
    await writeFile(join(dir, '.git-sha'), 'a1b2c3d4\n')

    assert.deepEqual(await readBuildInfo(sources()), { version: '1.4.2', sha: 'a1b2c3d4' })
  })

  test('test_non_empty_env_values_override_the_image_files', async ({ assert }) => {
    await writeFile(join(dir, '.app-version'), '1.4.2')
    await writeFile(join(dir, '.git-sha'), 'a1b2c3d4')

    const info = await readBuildInfo(sources({ versionFromEnv: '9.9.9', shaFromEnv: 'feedface' }))

    assert.deepEqual(info, { version: '9.9.9', sha: 'feedface' })
  })

  test('test_blank_env_values_do_not_override_the_image_files', async ({ assert }) => {
    await writeFile(join(dir, '.app-version'), '1.4.2')
    await writeFile(join(dir, '.git-sha'), 'a1b2c3d4')

    const info = await readBuildInfo(sources({ versionFromEnv: '  ', shaFromEnv: '' }))

    assert.deepEqual(info, { version: '1.4.2', sha: 'a1b2c3d4' })
  })

  test('test_a_checkout_reports_its_package_version_and_sha_dev', async ({ assert }) => {
    await writeFile(join(dir, 'package.json'), '{"version":"0.3.0"}')

    assert.deepEqual(await readBuildInfo(sources()), { version: '0.3.0', sha: 'dev' })
  })

  test('test_build_info_never_throws_when_every_file_is_missing', async ({ assert }) => {
    assert.deepEqual(await readBuildInfo(sources()), { version: 'dev', sha: 'dev' })
  })
})
