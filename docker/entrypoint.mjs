// SPDX-License-Identifier: AGPL-3.0-only
/**
 * Container entrypoint (copied next to the compiled API, see Dockerfile).
 *
 * 1. Creates the folder of DB_PATH.
 * 2. MIGRATE_ON_START=true runs `node ace migration:run --force`. When it
 *    fails the server never starts and the process exits non-zero, so the
 *    deployment rolls back. Safe because one container at a time owns the
 *    SQLite file (stop-first updates).
 * 3. Starts the HTTP server in this same process, so SIGTERM reaches it.
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'

// The database holds unredacted trees: every file from here on is owner-only.
// Child processes inherit it.
process.umask(0o077)

const appRoot = import.meta.dirname

if (process.env.DB_PATH) {
  mkdirSync(dirname(resolve(appRoot, process.env.DB_PATH)), { recursive: true })
}

if (['1', 'true'].includes(process.env.MIGRATE_ON_START ?? '')) {
  console.log('entrypoint: running migrations')
  const { status } = spawnSync(process.execPath, ['ace.js', 'migration:run', '--force'], {
    cwd: appRoot,
    stdio: 'inherit',
  })
  if (status !== 0) {
    console.error('entrypoint: migrations failed, refusing to start')
    process.exit(status || 1)
  }
}

await import('./bin/server.js')
