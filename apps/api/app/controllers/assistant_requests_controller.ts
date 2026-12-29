import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import type { AssistantDecision, AssistantRequest } from '@monkiroots/shared'
import Tree from '#models/tree'
import { clientTrust } from '#domain/oauth/redirect_uri'
import { TreeApiError } from '#exceptions/tree_api_error'
import { AskedQuestions } from '#services/oauth/asked_questions'
import { AuthorizationService } from '#services/oauth/authorization_service'
import { TreeRegistry } from '#services/tree_registry'
import { UnlockAttempts } from '#services/unlock_attempts'
import { UnlockCookie } from '#services/unlock_cookie'
import { approveAssistantValidator } from '#validators/approve_assistant_validator'

/** What the consent page asks and answers: who wants to read, and which tree. */
@inject()
export default class AssistantRequestsController {
  constructor(
    private readonly asked: AskedQuestions,
    private readonly attempts: UnlockAttempts,
    private readonly authorization: AuthorizationService,
    private readonly cookie: UnlockCookie,
    private readonly registry: TreeRegistry
  ) {}

  async show(ctx: HttpContext): Promise<AssistantRequest> {
    const request = await this.authorization.pending(this.#askedHere(ctx))
    const { trust, host, displayName } = clientTrust(
      request.redirectUri,
      request.oauthClient.clientName
    )
    const unlocked = await this.cookie.treesOpenedWithThePassphrase(ctx)
    return {
      trust,
      name: displayName,
      host,
      expiresAt: new Date(request.expiresAt).toISOString(),
      trees: unlocked
        .filter(({ assistantsAllowed }) => assistantsAllowed)
        .map(({ slug, name }) => ({ slug, name })),
    }
  }

  async approve(ctx: HttpContext): Promise<AssistantDecision> {
    const requestId = this.#askedHere(ctx)
    const { tree: slug, passphrase } = await ctx.request.validateUsing(approveAssistantValidator)
    // First, so that a question nobody can answer any more costs no attempt.
    await this.authorization.pending(requestId)
    const tree = await this.#provenTree(ctx, slug, passphrase)
    const redirectUrl = await this.authorization.approve(requestId, tree)
    this.asked.remove(ctx, requestId)
    return { redirectUrl }
  }

  async deny(ctx: HttpContext): Promise<AssistantDecision> {
    const requestId = this.#askedHere(ctx)
    const redirectUrl = await this.authorization.deny(requestId)
    this.asked.remove(ctx, requestId)
    return { redirectUrl }
  }

  /** The id of the question, which has to be one that this browser was asked. */
  #askedHere(ctx: HttpContext): string {
    const requestId = String(ctx.params.requestId)
    this.asked.require(ctx, requestId)
    return requestId
  }

  /**
   * The tree, for whoever has its passphrase or unlocked it with it in this browser.
   * A browser that came in with an invitation has to type the passphrase: a
   * connection outlives the invitation, so only the passphrase may make one. A
   * tree that does not exist, one that takes no assistants and a wrong passphrase
   * get the same answer, count the same and take as long.
   */
  async #provenTree(ctx: HttpContext, slug: string, passphrase?: string): Promise<Tree> {
    const tree = await Tree.findBy('slug', slug)
    if (passphrase === undefined) {
      if (tree?.assistantsAllowed && (await this.cookie.hasThePassphrase(ctx, tree))) return tree
      throw new TreeApiError('E_TREE_NOT_FOUND')
    }
    const attempt = this.attempts.start(ctx, tree)
    const isRight = await this.registry.verifyPassphrase(tree, passphrase)
    if (tree === null || !isRight || !tree.assistantsAllowed) {
      throw new TreeApiError('E_TREE_NOT_FOUND')
    }
    attempt.succeeded()
    return tree
  }
}
