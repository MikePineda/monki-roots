import { fileURLToPath } from 'node:url'
import env from '#start/env'
import app from '@adonisjs/core/services/app'
import { defineConfig } from '@adonisjs/lucid'
import { applySqlitePragmas } from '#services/sqlite_pragmas'
import { sqliteFile } from '#services/sqlite_file'

const dbConfig = defineConfig({
  connection: 'sqlite',

  connections: {
    sqlite: {
      client: 'better-sqlite3',
      connection: {
        filename: sqliteFile(fileURLToPath(app.appRoot), env.get('DB_PATH')),
      },
      useNullAsDefault: true,
      pool: {
        afterCreate: applySqlitePragmas,
      },
      migrations: {
        naturalSort: true,
        paths: ['database/migrations'],
      },
      // Off until the first model exists: with no tables Lucid writes a
      // database/schema.ts whose only import is unused, and typecheck fails.
      schemaGeneration: {
        enabled: false,
      },
      debug: app.inDev && env.get('LOG_LEVEL') === 'debug',
    },
  },
})

export default dbConfig
