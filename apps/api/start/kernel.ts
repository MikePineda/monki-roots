/*
|--------------------------------------------------------------------------
| HTTP kernel file
|--------------------------------------------------------------------------
|
| Server middleware runs on every request (even without a matching route);
| router middleware runs on matched routes only.
|
*/

import router from '@adonisjs/core/services/router'
import server from '@adonisjs/core/services/server'

server.errorHandler(() => import('#exceptions/handler'))

server.use([
  () => import('#middleware/container_bindings_middleware'),
  // Before the static files, so index.html carries the headers too.
  () => import('#middleware/no_index_middleware'),
  () => import('#middleware/protective_headers_middleware'),
  // The copies made with the image; what has none goes on to the next one.
  () => import('#middleware/compressed_files_middleware'),
  // Serves build/public (the Angular build) with the PWA cache policy.
  () => import('@adonisjs/static/static_middleware'),
])

router.use([
  () => import('#middleware/assistant_routes_middleware'),
  () => import('#middleware/body_parser_middleware'),
])

export const middleware = router.named({
  rateLimit: () => import('#middleware/rate_limit_middleware'),
  sameSiteJson: () => import('#middleware/same_site_json_middleware'),
})
