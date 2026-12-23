// SPDX-License-Identifier: AGPL-3.0-only
// Runs the real entrypoint next to a fake API (ace.js, bin/server.js).
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

function fakeApp(t, { migrationExit = 0 } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'monkiroots-entrypoint-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  mkdirSync(join(root, 'bin'))
  copyFileSync(new URL('./entrypoint.mjs', import.meta.url), join(root, 'entrypoint.mjs'))
  writeFileSync(join(root, 'package.json'), '{"type":"module"}')
  writeFileSync(
    join(root, 'ace.js'),
    `console.log('ace', process.argv.slice(2).join(' ')); process.exit(${migrationExit})`
  )
  writeFileSync(join(root, 'bin/server.js'), `console.log('server', process.pid)`)
  return root
}

const run = (root, env) =>
  spawnSync(process.execPath, [join(root, 'entrypoint.mjs')], {
    env: { PATH: process.env.PATH, ...env },
    encoding: 'utf8',
  })

test('test_entrypoint_migrates_then_starts_the_server', (t) => {
  const { status, stdout } = run(fakeApp(t), { MIGRATE_ON_START: 'true' })

  assert.equal(status, 0)
  assert.match(stdout, /ace migration:run --force[\s\S]*server \d+/)
})

test('test_entrypoint_does_not_migrate_when_disabled', (t) => {
  const { status, stdout } = run(fakeApp(t), { MIGRATE_ON_START: 'false' })

  assert.equal(status, 0)
  assert.doesNotMatch(stdout, /ace/)
  assert.match(stdout, /server/)
})

test('test_entrypoint_refuses_to_start_when_migrations_fail', (t) => {
  const { status, stdout, stderr } = run(fakeApp(t, { migrationExit: 3 }), {
    MIGRATE_ON_START: 'true',
  })

  assert.equal(status, 3)
  assert.doesNotMatch(stdout, /server/)
  assert.match(stderr, /refusing to start/)
})

test('test_entrypoint_creates_the_database_folder', (t) => {
  const root = fakeApp(t)

  run(root, { DB_PATH: join(root, 'data/nested/tree.sqlite') })

  assert.ok(existsSync(join(root, 'data/nested')))
})

test('test_every_file_the_container_creates_is_owner_only', (t) => {
  const root = fakeApp(t)
  const write = (name) =>
    `import { writeFileSync } from 'node:fs'; writeFileSync(process.env.DB_PATH + '${name}', '')`
  writeFileSync(join(root, 'ace.js'), write('-from-ace'))
  writeFileSync(join(root, 'bin/server.js'), write('-from-server'))
  const file = join(root, 'data/tree.sqlite')

  run(root, { DB_PATH: file, MIGRATE_ON_START: 'true' })

  const modeOf = (path) => (statSync(path).mode & 0o777).toString(8)
  assert.equal(modeOf(join(root, 'data')), '700')
  assert.equal(modeOf(`${file}-from-ace`), '600')
  assert.equal(modeOf(`${file}-from-server`), '600')
})

test('test_server_runs_in_the_entrypoint_process_and_receives_sigterm', async (t) => {
  const root = fakeApp(t)
  writeFileSync(
    join(root, 'bin/server.js'),
    `process.on('SIGTERM', () => { console.log('graceful'); process.exit(0) })
     setInterval(() => {}, 1000)
     console.log('server', process.pid)`
  )
  const child = spawn(process.execPath, [join(root, 'entrypoint.mjs')], {
    env: { PATH: process.env.PATH },
  })
  let output = ''
  child.stdout.on('data', (chunk) => (output += chunk))
  await once(child.stdout, 'data')
  assert.match(output, new RegExp(`server ${child.pid}`))

  child.kill('SIGTERM')
  const [code] = await once(child, 'close')

  assert.equal(code, 0)
  assert.match(output, /graceful/)
})
