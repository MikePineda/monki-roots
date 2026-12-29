import { AuthorizeRefusal } from '#exceptions/authorize_refusal'
import { OAuthProtocolError } from '#services/oauth/oauth_protocol_error'
import app from '@adonisjs/core/services/app'
import { type HttpContext, ExceptionHandler } from '@adonisjs/core/http'

/**
 * JSON-only error rendering: `{ code, message }`. A 5xx shows the debug page
 * in development and a generic body in production, so driver messages, file
 * paths and table names never leave the server.
 */
export default class HttpExceptionHandler extends ExceptionHandler {
  protected override debug = !app.inProduction

  /** Everyday answers of the tree routes; nothing to look at in the log. */
  protected override ignoreCodes = [
    'E_TREE_NOT_FOUND',
    'E_REQUEST_NOT_FOUND',
    'E_INVITATION_NOT_FOUND',
    'E_VISITOR_NOT_FOUND',
    'E_FEEDBACK_NOT_FOUND',
    'E_ROUTE_NOT_FOUND',
    'E_OAUTH',
  ]

  override async handle(error: unknown, ctx: HttpContext): Promise<unknown> {
    // Two protocols with a shape of their own.
    if (error instanceof OAuthProtocolError || error instanceof AuthorizeRefusal) {
      return error.handle(error, ctx)
    }
    const httpError = this.toHttpError(error) as { status: number; code?: string; message: string }

    // The parser's own message quotes the body, which may hold a passphrase.
    if (error instanceof SyntaxError && 'body' in error) {
      return ctx.response
        .status(400)
        .send({ code: 'E_INVALID_JSON', message: 'The body is not valid JSON' })
    }
    // The framework's own message quotes the address, which may name a tree or a person.
    if (httpError.code === 'E_ROUTE_NOT_FOUND') {
      return ctx.response
        .status(404)
        .send({ code: 'E_ROUTE_NOT_FOUND', message: 'There is no such route' })
    }
    if (httpError.status >= 400 && httpError.status < 500) {
      return ctx.response
        .status(httpError.status)
        .send({ code: httpError.code ?? 'E_BAD_REQUEST', message: httpError.message })
    }
    if (!this.debug) {
      return ctx.response
        .status(httpError.status)
        .send({ code: 'E_INTERNAL_SERVER_ERROR', message: 'Internal server error' })
    }
    return super.handle(error, ctx)
  }
}
