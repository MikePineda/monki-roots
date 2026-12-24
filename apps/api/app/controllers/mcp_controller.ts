import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import { McpDoor } from '#mcp/http/door'

/** `/mcp`: what an assistant calls with its token. */
@inject()
export default class McpController {
  constructor(private readonly door: McpDoor) {}

  handle(ctx: HttpContext) {
    return this.door.serve(ctx)
  }
}
