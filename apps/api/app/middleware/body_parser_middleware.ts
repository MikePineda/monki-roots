import app from '@adonisjs/core/services/app'
import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import AdonisBodyParserMiddleware from '@adonisjs/core/bodyparser_middleware'
import bodyParserConfig from '#config/bodyparser'
import { isMachineRoute } from '#domain/assistant_routes'

/** Far above a call of a tool, which takes less than 2 KB. */
const MACHINE_LIMIT = '64kb'

const forMachines = new AdonisBodyParserMiddleware({
  ...bodyParserConfig,
  form: { ...bodyParserConfig.form, limit: MACHINE_LIMIT },
  json: { ...bodyParserConfig.json, limit: MACHINE_LIMIT },
  raw: { ...bodyParserConfig.raw, limit: MACHINE_LIMIT },
})

/**
 * The parser of the framework, with a small limit where anybody may call: the
 * body is read before anything asks who is there.
 */
export default class BodyParserMiddleware {
  async handle(ctx: HttpContext, next: NextFn) {
    const parser = isMachineRoute(ctx.route?.pattern)
      ? forMachines
      : await app.container.make(AdonisBodyParserMiddleware)
    return parser.handle(ctx, next)
  }
}
