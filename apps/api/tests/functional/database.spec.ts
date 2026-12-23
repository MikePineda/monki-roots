import { test } from '@japa/runner'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import ace from '@adonisjs/core/services/ace'
import app from '@adonisjs/core/services/app'
import db from '@adonisjs/lucid/services/db'
import env from '#start/env'
import { DatabasePing } from '#services/database_ping'
import { sqliteFile } from '#services/sqlite_file'

/** A second connection with the app's own settings, on another file. */
function addConnection(name: string, filename: string) {
  const { connections } = app.config.get<{ connections: { sqlite: any } }>('database')
  db.manager.add(name, { ...connections.sqlite, connection: { filename } })
  return () => db.manager.close(name, true)
}

const runFolder = () => join(env.get('DB_PATH'), '..')

test.group('SQLite connection', () => {
  test('test_every_connection_uses_wal_foreign_keys_and_a_busy_timeout', async ({
    assert,
    cleanup,
  }) => {
    cleanup(addConnection('second', join(runFolder(), 'second.sqlite')))

    for (const name of [db.primaryConnectionName, 'second']) {
      const pragma = async (setting: string) => {
        const [row] = await db.connection(name).rawQuery(`PRAGMA ${setting}`)
        return Object.values(row)[0]
      }

      assert.equal(await pragma('journal_mode'), 'wal', name)
      assert.equal(await pragma('foreign_keys'), 1, name)
      assert.equal(await pragma('busy_timeout'), 5000, name)
    }
  })

  test('test_database_file_is_the_one_named_by_db_path', async ({ assert }) => {
    const [main] = await db.rawQuery('PRAGMA database_list')

    assert.isTrue(existsSync(env.get('DB_PATH')))
    assert.isTrue(main.file.endsWith(env.get('DB_PATH')))
  })

  test('test_database_folder_is_created_when_missing', ({ assert }) => {
    const file = sqliteFile(runFolder(), 'nested/folder/tree.sqlite')

    assert.equal(file, join(runFolder(), 'nested/folder/tree.sqlite'))
    assert.isTrue(existsSync(join(runFolder(), 'nested/folder')))
  })

  test('test_database_ping_is_true_for_the_app_database', async ({ assert }) => {
    assert.isTrue(await new DatabasePing().isReachable())
  })

  test('test_database_ping_is_false_when_the_file_cannot_be_opened', async ({
    assert,
    cleanup,
  }) => {
    cleanup(addConnection('unreachable', join(runFolder(), 'missing-folder/tree.sqlite')))

    assert.isFalse(await new DatabasePing().isReachable('unreachable'))
  })

  test('test_migrations_run_on_an_empty_set', async ({ assert }) => {
    const command = await ace.exec('migration:run', [])

    assert.equal(command.exitCode ?? 0, 0)
  })
})
