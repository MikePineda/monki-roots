import { test } from '@japa/runner'
import { readFile } from 'node:fs/promises'
import app from '@adonisjs/core/services/app'
import { envSchema, validateEnv } from '#start/env_schema'

async function assignedNames(path: string): Promise<string[]> {
  const text = await readFile(path, 'utf8')
  return [...text.matchAll(/^([A-Z][A-Z0-9_]*)=/gm)].map((match) => match[1])
}

const REQUIRED = {
  NODE_ENV: 'test',
  HOST: '127.0.0.1',
  PORT: '3333',
  APP_KEY: 'test-key-not-real-0123456789abcdef',
  LOG_LEVEL: 'info',
  DB_PATH: '/data/monki-roots.sqlite',
  MIGRATE_ON_START: 'true',
}

test.group('Environment schema', () => {
  test('test_a_complete_set_of_required_values_boots', ({ assert }) => {
    const env = validateEnv(REQUIRED)

    assert.equal(env.PORT, 3333)
    assert.isTrue(env.MIGRATE_ON_START)
    assert.equal(env.APP_KEY.release(), REQUIRED.APP_KEY)
  })

  test('test_boot_fails_when_{$self}_is_missing')
    .with(Object.keys(REQUIRED) as (keyof typeof REQUIRED)[])
    .run(({ assert }, name) => {
      assert.throws(() => validateEnv({ ...REQUIRED, [name]: undefined }), new RegExp(name))
    })

  test('test_boot_fails_on_a_malformed_value', ({ assert }) => {
    assert.throws(() => validateEnv({ ...REQUIRED, PORT: 'not-a-number' }), /PORT/)
    assert.throws(() => validateEnv({ ...REQUIRED, MIGRATE_ON_START: 'maybe' }), /MIGRATE_ON_START/)
    assert.throws(() => validateEnv({ ...REQUIRED, LOG_LEVEL: 'loud' }), /LOG_LEVEL/)
  })

  test('test_trusted_proxy_accepts_only_cloudflare_or_empty', ({ assert }) => {
    const trusted = (value?: string) =>
      validateEnv({ ...REQUIRED, TRUSTED_PROXY: value }).TRUSTED_PROXY

    assert.equal(trusted('cloudflare'), 'cloudflare')
    assert.isUndefined(trusted(''))
    assert.isUndefined(trusted(undefined))
    assert.throws(() => trusted('everyone'), /TRUSTED_PROXY/)
  })

  test('test_backups_are_kept_for_whole_days', ({ assert }) => {
    const days = (value?: string) =>
      validateEnv({ ...REQUIRED, BACKUP_KEEP_DAYS: value }).BACKUP_KEEP_DAYS

    assert.equal(days('30'), 30)
    assert.isUndefined(days(''))
    assert.isUndefined(days(undefined))
    for (const value of ['0', '-1', '1.5', 'soon']) {
      assert.throws(() => days(value), /BACKUP_KEEP_DAYS/)
    }
  })

  test('test_optional_variables_may_be_present_and_empty', ({ assert }) => {
    const env = validateEnv({ ...REQUIRED, TREE_PASSPHRASE: '', APP_VERSION: '', GIT_SHA: '' })

    assert.isUndefined(env.TREE_PASSPHRASE)
    assert.isUndefined(env.APP_VERSION)
    assert.isUndefined(env.GIT_SHA)
  })

  test('test_secrets_never_print_their_value', ({ assert }) => {
    const env = validateEnv({ ...REQUIRED, TREE_PASSPHRASE: 'fake-tree-passphrase' })

    assert.notInclude(String(env.APP_KEY), REQUIRED.APP_KEY)
    assert.notInclude(JSON.stringify({ passphrase: env.TREE_PASSPHRASE }), 'fake-tree-passphrase')
  })

  test('test_env_example_documents_exactly_the_variables_the_app_reads', async ({ assert }) => {
    const documented = await assignedNames(app.makePath('.env.example'))

    assert.sameMembers(documented, Object.keys(envSchema))
  })

  test('test_selfhost_example_sets_only_variables_the_app_reads', async ({ assert }) => {
    const names = await assignedNames(app.makePath('../../.env.selfhost.example'))

    assert.isNotEmpty(names)
    assert.deepEqual(
      names.filter((name) => !(name in envSchema)),
      []
    )
  })
})
