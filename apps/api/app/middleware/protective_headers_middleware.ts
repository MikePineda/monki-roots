import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import { PROTECTIVE_HEADERS } from '#domain/protective_headers'

/** On the web app, its files, the API and every error alike. */
export default class ProtectiveHeadersMiddleware {
  handle({ response }: HttpContext, next: NextFn) {
    for (const [name, value] of Object.entries(PROTECTIVE_HEADERS)) response.header(name, value)
    return next()
  }
}
