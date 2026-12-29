// SPDX-License-Identifier: AGPL-3.0-only
// Rules of the repository itself: attribution, CI, cloud layer, dependencies.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const read = (path) => readFileSync(join(root, path), 'utf8')
const json = (path) => JSON.parse(read(path))

/** The text of one job of ci.yml. */
function job(name) {
  const [, body] = read('.github/workflows/ci.yml').split(new RegExp(`^  ${name}:$`, 'm'))
  assert.ok(body, `job ${name}`)
  return body.split(/^ {2}[\w-]+:$/m)[0]
}

const requiredChecks = () =>
  json('.github/rulesets/main.json')
    .rules.find(({ type }) => type === 'required_status_checks')
    .parameters.required_status_checks.map(({ context }) => context)

test('test_commits_and_pull_requests_carry_no_session_link', () => {
  assert.equal(json('.claude/settings.json').attribution.sessionUrl, false)
})

test('test_session_start_hook_runs_the_cloud_setup', () => {
  const [entry] = json('.claude/settings.json').hooks.SessionStart

  assert.equal(entry.matcher, 'startup|resume')
  assert.match(entry.hooks[0].command, /scripts\/cloud-setup\.sh$/)
})

test('test_cloud_setup_does_nothing_on_a_laptop', (t) => {
  const folder = mkdtempSync(join(tmpdir(), 'monkiroots-cloud-'))
  t.after(() => rmSync(folder, { recursive: true, force: true }))

  const { status, stdout } = spawnSync('bash', [join(root, 'scripts/cloud-setup.sh')], {
    env: { PATH: process.env.PATH, CLAUDE_PROJECT_DIR: folder },
    encoding: 'utf8',
  })

  assert.equal(status, 0)
  assert.equal(stdout, '')
  assert.deepEqual(readdirSync(folder), [])
})

test('test_cloud_setup_always_exits_zero', () => {
  const script = read('scripts/cloud-setup.sh')

  assert.match(script, /\nexit 0\n$/)
  assert.doesNotMatch(script, /^set -\w*e/m)
})

test('test_no_project_mcp_servers', () => {
  assert.equal(existsSync(join(root, '.mcp.json')), false)
})

test('test_verify_is_the_quick_gate_plus_e2e', () => {
  const { scripts } = json('package.json')

  assert.equal(scripts.verify, 'npm run verify:quick && npm run e2e')
  for (const step of ['format:check', 'lint', 'typecheck', 'test', 'build', 'test:guards']) {
    assert.ok(scripts['verify:quick'].includes(step), step)
  }
})

test('test_every_required_check_is_a_ci_job', () => {
  const checks = requiredChecks()

  assert.deepEqual(checks, [
    'ci',
    'commitlint',
    'gitleaks',
    'privacy',
    'cloud-parity',
    'image-arm64',
  ])
  checks.forEach(job)
})

test('test_e2e_does_not_block_merges_yet', () => {
  assert.match(job('e2e'), /^ {4}continue-on-error: true$/m)
  assert.match(job('e2e-webkit'), /^ {4}continue-on-error: true$/m)
  assert.match(job('cloud-parity'), /id: e2e\n\s+continue-on-error: true/)
})

test('test_ci_runs_the_same_gate_as_a_laptop', () => {
  assert.match(job('ci'), /run: npm run verify:quick/)
  assert.match(job('cloud-parity'), /bash scripts\/test-offline\.sh/)
  assert.match(job('image-arm64'), /runs-on: ubuntu-24\.04-arm/)
  assert.match(job('image-arm64'), /scripts\/ci\/image-smoke\.sh/)
})

test('test_known_vulnerabilities_are_looked_for_without_blocking_merges', () => {
  const scanner = read('.github/workflows/osv-scanner.yml')

  assert.match(scanner, /^ {2}pull_request:$/m)
  assert.match(scanner, /^ {4}- cron:/m)
  assert.doesNotMatch(scanner, /secrets\./)
  assert.match(
    job('ci'),
    /continue-on-error: true\n\s+run: npm audit --omit=dev --audit-level=high/
  )
  assert.ok(!requiredChecks().some((name) => /osv|audit/.test(name)))
})

test('test_no_database_service_anywhere', () => {
  for (const path of ['.github/workflows/ci.yml', 'compose.yaml', 'scripts/cloud-setup.sh']) {
    assert.doesNotMatch(read(path), /postgres|mysql|redis|minio/i, path)
  }
  assert.doesNotMatch(read('.github/workflows/ci.yml'), /^ {4}services:/m)
})

test('test_dependabot_never_bumps_the_node_image_alone', () => {
  const [, docker] = read('.github/dependabot.yml').split('package-ecosystem: docker')

  // No `update-types` under the entry: every update is ignored, not only majors.
  assert.match(docker, /- dependency-name: node\n(?!\s+update-types:)/)
})

test('test_release_please_starts_from_the_package_version', () => {
  const manifest = json('.release-please-manifest.json')['.']

  assert.match(manifest, /^\d+\.\d+\.\d+$/)
  assert.equal(manifest, json('package.json').version)
})

test('test_private_files_are_gitignored', () => {
  const ignored = (path) =>
    spawnSync('git', ['check-ignore', '-q', path], { cwd: root }).status === 0

  for (const path of [
    'docs/internal/notes.md',
    'tree.ged',
    'export.json.gz',
    'apps/api/tmp/monki-roots.sqlite',
    'apps/api/.env',
    '.env',
    'bruno/environments/production.local.bru',
  ]) {
    assert.ok(ignored(path), path)
  }
  for (const path of ['apps/api/.env.example', 'apps/api/.env.test', 'e2e/e2e.env']) {
    assert.ok(!ignored(path), path)
  }
})

test('test_the_web_and_the_server_read_the_line_of_a_descendant_with_the_same_code', () => {
  // The store of the web may take nothing but a constant from the shared package
  // (`lazy_loading.spec.ts`), so the web keeps its file. Until it can import the shared
  // one, the two are one text: a change goes into both or into neither.
  assert.equal(
    read('apps/web/src/app/domain/tree/descendant_line.ts'),
    read('packages/shared/src/domain/visitor/descendant_line.ts')
  )
})
