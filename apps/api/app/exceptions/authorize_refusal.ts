import { Exception } from '@adonisjs/core/exceptions'
import type { HttpContext } from '@adonisjs/core/http'
import { authorizeRefusalPage } from '#services/oauth/authorize_refusal_page'
import type { AuthorizeRefusalCode } from '#services/oauth/authorize_refusal_page'

const MESSAGES: Record<AuthorizeRefusalCode, string> = {
  E_UNKNOWN_CLIENT: 'There is no such client: register again',
  E_UNKNOWN_REDIRECT_URI: 'The redirect URI is not one the client registered',
  E_INVALID_AUTHORIZE_REQUEST: 'The authorization request is not valid',
}

/** `script` and links have no place here: nothing on the page comes from the client. */
const POLICY = "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'"

/** An authorization request that must not send the browser anywhere: a page for a person, JSON for a program. */
export class AuthorizeRefusal extends Exception {
  constructor(readonly refusal: AuthorizeRefusalCode) {
    super(MESSAGES[refusal], { status: 400, code: refusal })
  }

  handle(_error: unknown, { request, response }: HttpContext) {
    response.status(this.status)
    if (!request.header('accept')?.includes('text/html')) {
      return response.send({ code: this.refusal, message: this.message })
    }
    const language = request.language(['es', 'en']) === 'en' ? 'en' : 'es'
    response.header('Content-Type', 'text/html; charset=utf-8')
    response.header('Content-Security-Policy', POLICY)
    return response.send(authorizeRefusalPage(this.refusal, language))
  }
}
