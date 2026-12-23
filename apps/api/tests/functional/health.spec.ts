import { test } from '@japa/runner'
import { readFile } from 'node:fs/promises'
import app from '@adonisjs/core/services/app'
import { DatabasePing } from '#services/database_ping'

class UnreachableDatabase extends DatabasePing {
  override async isReachable() {
    return false
  }
}

test.group('Health', () => {
  test('test_health_reports_version_and_sha', async ({ client }) => {
    const root = JSON.parse(await readFile(app.makePath('../../package.json'), 'utf8'))

    const response = await client.get('/api/health')

    response.assertStatus(200)
    response.assertBody({ status: 'ok', version: root.version, sha: 'dev' })
  })

  test('test_health_is_degraded_when_database_is_unreachable', async ({ client }) => {
    app.container.swap(DatabasePing, () => new UnreachableDatabase())
    try {
      const response = await client.get('/api/health')

      response.assertStatus(503)
      response.assertBody({ status: 'degraded' })
    } finally {
      app.container.restore(DatabasePing)
    }
  })

  test('test_health_is_never_cached', async ({ client }) => {
    const response = await client.get('/api/health')

    response.assertHeader('cache-control', 'no-store')
  })
})
