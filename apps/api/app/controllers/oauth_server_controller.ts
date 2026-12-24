import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import { AskedQuestions } from '#services/oauth/asked_questions'
import { AuthorizationService } from '#services/oauth/authorization_service'
import { ClientRegistry } from '#services/oauth/client_registry'
import { OauthPruner } from '#services/oauth/oauth_pruner'
import { TokenService } from '#services/oauth/token_service'

/**
 * What programs call to get access, and `authorize`, where they send a browser.
 * Under `/api/`, because the service worker answers any other navigation with the app.
 */
@inject()
export default class OauthServerController {
  constructor(
    private readonly asked: AskedQuestions,
    private readonly authorization: AuthorizationService,
    private readonly registry: ClientRegistry,
    private readonly pruner: OauthPruner,
    private readonly tokens: TokenService
  ) {}

  async register({ request, response }: HttpContext) {
    await this.pruner.prune()
    const registration = await this.registry.register(request.body())
    response.status(201)
    return registration
  }

  /** By hand: `response.redirect` may add the query of this request to the address. */
  async authorize(ctx: HttpContext) {
    const { request, response } = ctx
    const target = await this.authorization.park(request.qs(), (requestId) =>
      this.asked.add(ctx, requestId)
    )
    response.status(302).header('Location', target)
    return ''
  }

  token({ request }: HttpContext) {
    return this.tokens.exchange(request.body())
  }

  /** The same answer whatever the token was. */
  async revoke({ request, response }: HttpContext) {
    await this.tokens.revoke(request.body())
    return response.status(200).send('')
  }
}
