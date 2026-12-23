import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import env from '#start/env'
import app from '@adonisjs/core/services/app'
import type { SnapshotSettings } from '#services/database_snapshotter'

const appRoot = fileURLToPath(app.appRoot)
const database = resolve(appRoot, env.get('DB_PATH'))

/** What `node ace db:snapshot` copies, and where to. */
const backupConfig: SnapshotSettings = {
  database,
  folder: resolve(appRoot, env.get('BACKUP_DIR') ?? join(dirname(database), 'backups')),
  keepDays: env.get('BACKUP_KEEP_DAYS') ?? 14,
}

export default backupConfig
