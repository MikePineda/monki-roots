import { test } from '@japa/runner'
import { existsSync } from 'node:fs'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import app from '@adonisjs/core/services/app'

/**
 * The real files only exist once the Angular build is copied into public/
 * (Docker image, E2E). Stand-ins are written when they are missing.
 */
const STAND_INS = {
  'index.html': '<!doctype html><title>shell</title><app-root></app-root>',
  'ngsw-worker.js': '// worker',
  'manifest.webmanifest': '{}',
  'ngsw.json': '{}',
}

test.group('Web app', (group) => {
  group.setup(async () => {
    const created: string[] = []
    await mkdir(app.publicPath(), { recursive: true })
    for (const [name, content] of Object.entries(STAND_INS)) {
      if (!existsSync(app.publicPath(name))) {
        await writeFile(app.publicPath(name), content)
        created.push(app.publicPath(name))
      }
    }
    return async () => {
      await Promise.all(created.map((path) => rm(path)))
    }
  })

  test('test_{$self}_gets_the_web_app_shell_without_caching')
    .with(['/', '/index.html', '/some/client/route', '/apiary'])
    .run(async ({ client, assert }, path) => {
      const response = await client.get(path)

      response.assertStatus(200)
      assert.include(response.header('content-type'), 'text/html')
      assert.include(response.text(), '<app-root')
      response.assertHeader('cache-control', 'no-cache')
      response.assertHeader('x-robots-tag', 'noindex, nofollow')
    })

  test('test_{$self}_is_served_with_no_cache')
    // The last one as the service worker asks for it when it looks for a new build.
    .with(['/ngsw-worker.js', '/manifest.webmanifest', '/ngsw.json?ngsw-cache-bust=0.5'])
    .run(async ({ client }, path) => {
      const response = await client.get(path)

      response.assertStatus(200)
      response.assertHeader('cache-control', 'no-cache')
    })

  test('test_unknown_api_route_{$self}_answers_404_json')
    .with(['/api', '/api/does-not-exist'])
    .run(async ({ client, assert }, path) => {
      const response = await client.get(path)

      response.assertStatus(404)
      assert.include(response.header('content-type'), 'application/json')
      response.assertBodyContains({ code: 'E_ROUTE_NOT_FOUND' })
    })

  test('test_robots_txt_disallows_everything', async ({ client, assert }) => {
    const response = await client.get('/robots.txt')

    response.assertStatus(200)
    assert.include(response.header('content-type'), 'text/plain')
    assert.equal(response.text(), 'User-agent: *\nDisallow: /\n')
  })
})
