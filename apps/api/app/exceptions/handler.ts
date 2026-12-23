import app from '@adonisjs/core/services/app'
import { type HttpContext, ExceptionHandler } from '@adonisjs/core/http'

/**
 * JSON-only error rendering: `{ code, message }`. A 5xx shows the debug page
 * in development and a generic body in production, so driver messages, file
 * paths and table names never leave the server.
 */
export default class HttpExceptionHandler extends ExceptionHandler {
  protected override debug = !app.inProduction

  override async handle(error: unknown, ctx: HttpContext): Promise<unknown> {
    const httpError = this.toHttpError(error) as { status: number; code?: string; message: string }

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
