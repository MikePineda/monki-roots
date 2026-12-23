import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'

/** A family tree is private: every response asks search engines to stay away. */
export default class NoIndexMiddleware {
  handle({ response }: HttpContext, next: NextFn) {
    response.header('X-Robots-Tag', 'noindex, nofollow')
    return next()
  }
}
