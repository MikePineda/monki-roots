import { fileURLToPath } from 'node:url'
import env from '#start/env'
import app from '@adonisjs/core/services/app'
import { defineConfig } from '@adonisjs/lucid'
import { applySqlitePragmas } from '#services/sqlite_pragmas'
import { sqliteFile } from '#services/sqlite_file'

/** knex: a failed query names its SQL, never the values, which hold hashes and trees. */
const ERRORS_WITHOUT_VALUES = { compileSqlOnError: false }

const dbConfig = defineConfig({
  connection: 'sqlite',

  connections: {
    sqlite: {
      client: 'better-sqlite3',
      connection: {
        filename: sqliteFile(fileURLToPath(app.appRoot), env.get('DB_PATH')),
      },
      useNullAsDefault: true,
      ...ERRORS_WITHOUT_VALUES,
      pool: {
        afterCreate: applySqlitePragmas,
      },
      migrations: {
        naturalSort: true,
        paths: ['database/migrations'],
      },
      // Off: the models declare their columns, so running migrations never
      // rewrites a source file.
      schemaGeneration: {
        enabled: false,
      },
      debug: app.inDev && env.get('LOG_LEVEL') === 'debug',
    },
  },
})

export default dbConfig
