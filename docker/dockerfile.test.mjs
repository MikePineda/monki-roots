// SPDX-License-Identifier: AGPL-3.0-only
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const dockerfile = read('Dockerfile')
const stages = [...dockerfile.matchAll(/^FROM (\S+) AS (\S+)$/gm)].map(([, image, name]) => ({
  image,
  name,
}))
const runtime = dockerfile.slice(dockerfile.indexOf(' AS runtime'))

test('test_dockerfile_has_the_named_stages_with_runtime_last', () => {
  assert.deepEqual(
    stages.map(({ name }) => name),
    ['gitsha', 'deps', 'build', 'prod-deps', 'runtime']
  )
})

test('test_node_images_match_nvmrc', () => {
  const images = new Set(
    stages.map(({ image }) => image).filter((image) => image.startsWith('node:'))
  )

  assert.deepEqual([...images], [`node:${read('.nvmrc').trim()}-slim`])
})

test('test_runtime_is_unprivileged_utc_production', () => {
  assert.match(runtime, /NODE_ENV=production/)
  assert.match(runtime, /TZ=UTC/)
  assert.match(runtime, /^USER node$/m)
  assert.match(runtime, /chown node:node \/data/)
  assert.match(runtime, /^CMD \["node", "entrypoint\.mjs"\]$/m)
})

test('test_the_image_and_the_e2e_run_compress_the_web_app_after_copying_it', () => {
  for (const path of ['Dockerfile', 'scripts/e2e.sh']) {
    assert.match(read(path), /cp -R [^\n]*\/public\/[^\n]*\n[^\n]*node ace static:compress/, path)
  }
  // At run time the app writes to /data only.
  assert.doesNotMatch(runtime, /static:compress/)
})

test('test_healthcheck_uses_node_fetch_not_curl', () => {
  const healthcheck = /^HEALTHCHECK[^\n]*\\\n\s*(CMD .*)$/m.exec(runtime)?.[1] ?? ''

  assert.match(healthcheck, /^CMD \["node", "-e", "fetch\(.*\/api\/health/)
  assert.doesNotMatch(runtime.replace(/#.*/g, ''), /curl|wget/)
})

test('test_build_context_keeps_git_and_leaves_private_files_out', () => {
  const ignored = read('.dockerignore').split('\n')

  assert.ok(!ignored.includes('.git'))
  for (const entry of ['docs/internal', '**/.env', '**/*.sqlite*', '**/*.ged', '**/data']) {
    assert.ok(ignored.includes(entry), entry)
  }
})
