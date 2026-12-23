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

const HealthController = () => import('#controllers/health_controller')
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

router.get('robots.txt', [RobotsController, 'show']).as('robots.show')

/** SPA fallback. MUST stay the last route. */
router.get('*', [SpaController, 'show']).as('spa.fallback')
