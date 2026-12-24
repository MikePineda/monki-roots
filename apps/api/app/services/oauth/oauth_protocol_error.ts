import { Exception } from '@adonisjs/core/exceptions'
import type { HttpContext } from '@adonisjs/core/http'

/** Codes of RFC 6749 §5.2, RFC 7591 §3.2.2 and RFC 8707 §2. */
export type OAuthErrorName =
  | 'invalid_request'
  | 'invalid_client'
  | 'invalid_grant'
  | 'unsupported_grant_type'
  | 'invalid_target'
  | 'invalid_redirect_uri'
  | 'invalid_client_metadata'

/** A refusal in the shape OAuth clients read. The description is for their developers. */
export class OAuthProtocolError extends Exception {
  constructor(
    readonly error: OAuthErrorName,
    readonly description: string
  ) {
    super(description, { status: error === 'invalid_client' ? 401 : 400, code: 'E_OAUTH' })
  }

  handle(_error: unknown, { response }: HttpContext) {
    response.status(this.status).send({ error: this.error, error_description: this.description })
  }
}
