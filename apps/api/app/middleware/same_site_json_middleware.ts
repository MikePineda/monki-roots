import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import { isCrossSiteRequest } from '#domain/cross_site_request'
import { TreeApiError } from '#exceptions/tree_api_error'

/**
 * For routes that change the cookie: no page of another site may call them.
 * A form cannot send JSON, so asking for it stops the oldest browsers too.
 */
export default class SameSiteJsonMiddleware {
  handle({ request }: HttpContext, next: NextFn) {
    const isCrossSite = isCrossSiteRequest({
      secFetchSite: request.header('sec-fetch-site'),
      origin: request.header('origin'),
      host: request.host(),
    })
    if (isCrossSite) throw new TreeApiError('E_CROSS_SITE_REQUEST')

    const mediaType = request.header('content-type')?.split(';')[0].trim().toLowerCase()
    if (mediaType !== 'application/json') throw new TreeApiError('E_UNSUPPORTED_MEDIA_TYPE')
    return next()
  }
}
