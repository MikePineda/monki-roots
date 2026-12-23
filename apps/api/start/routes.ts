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
import { API_PREFIX } from '@monkiroots/shared'

const HealthController = () => import('#controllers/health_controller')
const RobotsController = () => import('#controllers/robots_controller')
const SpaController = () => import('#controllers/spa_controller')

router
  .group(() => {
    // Outside any version prefix on purpose: infrastructure depends on it.
    router.get('health', [HealthController, 'show']).as('health.show')
  })
  .prefix(API_PREFIX)

router.get('robots.txt', [RobotsController, 'show']).as('robots.show')

/** SPA fallback. MUST stay the last route. */
router.get('*', [SpaController, 'show']).as('spa.fallback')
