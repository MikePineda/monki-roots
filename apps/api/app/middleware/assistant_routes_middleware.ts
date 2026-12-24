import { errors, type HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import { isAssistantRoute } from '#domain/assistant_routes'
import { assistantsEnabled } from '#services/oauth/oauth_urls'

/**
 * Runs before the body is read. With assistants turned off their routes do not
 * exist. With them on nobody may keep an answer, errors included: some carry a
 * code or a token, and turning them off has to be noticed at once.
 */
export default class AssistantRoutesMiddleware {
  handle({ request, response, route }: HttpContext, next: NextFn) {
    if (!isAssistantRoute(route?.pattern)) return next()
    if (!assistantsEnabled()) throw new errors.E_ROUTE_NOT_FOUND([request.method(), request.url()])
    response.header('Cache-Control', 'no-store')
    response.header('CDN-Cache-Control', 'no-store')
    return next()
  }
}
