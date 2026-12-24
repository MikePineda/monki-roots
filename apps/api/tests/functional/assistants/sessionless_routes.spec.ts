import router from '@adonisjs/core/services/router'
import { test } from '@japa/runner'
import { isMachineRoute } from '#domain/assistant_routes'

/**
 * Every route that changes something without `sameSiteJson`, the protection of a
 * browser against other sites. No cookie opens any of these: a token does, or
 * nothing is needed. A new one fails here until somebody has thought about it.
 */
const WITHOUT_SAME_SITE = [
  'DELETE /mcp',
  'POST /api/oauth/register',
  'POST /api/oauth/revoke',
  'POST /api/oauth/token',
  'POST /mcp',
]

const MACHINE_ROUTES = [
  ...WITHOUT_SAME_SITE,
  'GET /.well-known/oauth-authorization-server',
  'GET /.well-known/oauth-protected-resource',
  'GET /.well-known/oauth-protected-resource/mcp',
  'GET /api/oauth/authorize',
  'GET /mcp',
]

const routes = () =>
  Object.values(router.toJSON())
    .flat()
    .flatMap((route) =>
      route.methods
        .filter((method) => method !== 'HEAD')
        .map((method) => ({ method, route, name: `${method} ${route.pattern}` }))
    )

test.group('Routes without a session', () => {
  test('test_only_these_write_without_asking_for_the_same_site', ({ assert }) => {
    const open = routes().filter(
      ({ method, route }) =>
        method !== 'GET' &&
        ![...route.middleware.all()].some(
          (middleware) =>
            typeof middleware === 'object' && String(middleware.name).includes('sameSiteJson')
        )
    )

    assert.sameMembers(
      open.map(({ name }) => name),
      WITHOUT_SAME_SITE
    )
  })

  test('test_only_these_are_for_programs', ({ assert }) => {
    const found = routes().filter(({ route }) => isMachineRoute(route.pattern))

    assert.sameMembers(
      found.map(({ name }) => name),
      MACHINE_ROUTES
    )
  })
})
