import type { HttpContext } from '@adonisjs/core/http'

/** `/robots.txt`: no crawler is welcome anywhere. */
export default class RobotsController {
  show({ response }: HttpContext) {
    response.type('text/plain')
    return 'User-agent: *\nDisallow: /\n'
  }
}
