/*
|--------------------------------------------------------------------------
| Routes file
|--------------------------------------------------------------------------
|
| The API lives under API_PREFIX (docs/CONTRACTS.md); every other GET belongs
| to the web app.
|
*/

import router from '@adonisjs/core/services/router'
import { API_PREFIX, API_V1_PREFIX } from '@monkiroots/shared'
import { middleware } from '#start/kernel'

const AssistantRequestsController = () => import('#controllers/assistant_requests_controller')
const HealthController = () => import('#controllers/health_controller')
const McpController = () => import('#controllers/mcp_controller')
const OauthDiscoveryController = () => import('#controllers/oauth_discovery_controller')
const OauthServerController = () => import('#controllers/oauth_server_controller')
const RobotsController = () => import('#controllers/robots_controller')
const SpaController = () => import('#controllers/spa_controller')
const TreeLocksController = () => import('#controllers/tree_locks_controller')
const TreePortraitsController = () => import('#controllers/tree_portraits_controller')
const TreesController = () => import('#controllers/trees_controller')
const TreeSnapshotsController = () => import('#controllers/tree_snapshots_controller')

router
  .group(() => {
    // Outside any version prefix on purpose: infrastructure depends on it.
    router.get('health', [HealthController, 'show']).as('health.show')
  })
  .prefix(API_PREFIX)

router
  .group(() => {
    router.get('/', [TreesController, 'show']).as('show')
    router.get('snapshot', [TreeSnapshotsController, 'show']).as('snapshot')
    router.get('portraits', [TreePortraitsController, 'index']).as('portraits.index')
    router.get('portraits/:personId', [TreePortraitsController, 'show']).as('portraits.show')
    router
      .group(() => {
        router.post('unlock', [TreeLocksController, 'unlock']).as('unlock')
        router.post('lock', [TreeLocksController, 'lock']).as('lock')
      })
      .use(middleware.sameSiteJson())
  })
  .prefix(`${API_V1_PREFIX}/trees/:slug`)
  .as('trees')

/**
 * Assistants (docs/CONTRACTS.md). All of it is 404 unless MCP_ENABLED is true. A
 * program calls the first group and `/mcp` without a cookie, so nothing there
 * asks for the same site; `sessionless_routes.spec.ts` lists them.
 */
router
  .group(() => {
    router
      .post('register', [OauthServerController, 'register'])
      .use(middleware.rateLimit('register'))
      .as('register')
    router
      .get('authorize', [OauthServerController, 'authorize'])
      .use(middleware.rateLimit('authorize'))
      .as('authorize')
    router
      .post('token', [OauthServerController, 'token'])
      .use(middleware.rateLimit('token'))
      .as('token')
    router
      .post('revoke', [OauthServerController, 'revoke'])
      .use(middleware.rateLimit('token'))
      .as('revoke')
  })
  .prefix(`${API_PREFIX}/oauth`)
  .as('oauth')

router
  .group(() => {
    router.get('/', [AssistantRequestsController, 'show']).as('show')
    router
      .group(() => {
        router.post('approve', [AssistantRequestsController, 'approve']).as('approve')
        router.post('deny', [AssistantRequestsController, 'deny']).as('deny')
      })
      .use(middleware.sameSiteJson())
  })
  .prefix(`${API_V1_PREFIX}/oauth/requests/:requestId`)
  .use(middleware.rateLimit('consent'))
  .as('assistant_requests')

router
  .group(() => {
    router
      .get('oauth-authorization-server', [OauthDiscoveryController, 'authorizationServer'])
      .as('authorization_server')
    router
      .get('oauth-protected-resource', [OauthDiscoveryController, 'protectedResource'])
      .as('protected_resource')
    router
      .get('oauth-protected-resource/mcp', [OauthDiscoveryController, 'protectedResource'])
      .as('protected_resource.mcp')
  })
  .prefix('.well-known')
  .as('discovery')

router
  .route('mcp', ['GET', 'POST', 'DELETE'], [McpController, 'handle'])
  .use(middleware.rateLimit('mcp'))
  .as('mcp')

router.get('robots.txt', [RobotsController, 'show']).as('robots.show')

/** SPA fallback. MUST stay the last route. */
router.get('*', [SpaController, 'show']).as('spa.fallback')
