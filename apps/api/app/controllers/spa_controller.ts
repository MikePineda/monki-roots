import { existsSync } from 'node:fs'
import app from '@adonisjs/core/services/app'
import { errors, type HttpContext } from '@adonisjs/core/http'
import { isApiPath } from '#domain/is_api_path'
import { cacheHeadersFor } from '#services/static_cache_policy'
import { COMPRESSED_FOLDER } from '#services/static_compressor'
import { staticEncodingFor } from '#services/static_encoding'

/**
 * Serves the Angular shell for every client-side route. Real files (bundles,
 * icons, the service worker) are answered earlier by the static middleware;
 * this only runs when no file matched.
 */
export default class SpaController {
  async show({ request, response }: HttpContext) {
    const indexPath = app.publicPath('index.html')
    // An unknown API route stays a JSON 404. Without a build (development)
    // `ng serve` serves the web app on :4200, not the API.
    if (isApiPath(request.url()) || !existsSync(indexPath)) {
      throw new errors.E_ROUTE_NOT_FOUND([request.method(), request.url()])
    }

    for (const [name, value] of Object.entries(cacheHeadersFor('index.html'))) {
      response.header(name, value)
    }
    response.header('Vary', 'Accept-Encoding')
    const encoding = staticEncodingFor(request)
    const copyPath = encoding && app.makePath(COMPRESSED_FOLDER, encoding, 'index.html')
    if (encoding === null || copyPath === null || !existsSync(copyPath)) {
      return response.download(indexPath)
    }
    response.header('Content-Encoding', encoding)
    return response.download(copyPath)
  }
}
