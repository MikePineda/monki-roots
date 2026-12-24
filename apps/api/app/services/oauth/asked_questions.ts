import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import { MAX_QUESTIONS_PER_BROWSER, OAUTH_LIFETIMES } from '#domain/oauth/limits'
import { hashSecret } from '#domain/oauth/secrets'
import { TreeApiError } from '#exceptions/tree_api_error'
import { Clock } from '#services/clock'
import { oauthUrls } from '#services/oauth/oauth_urls'

/**
 * The questions that a browser was sent to `authorize` with and has not answered, each in
 * an encrypted cookie of its own, so two that are asked at once do not overwrite each
 * other. Without it, whoever sends somebody the address of a consent page of their own
 * gets their tree. `Lax` and not `Strict`: `authorize` is reached from the chat app.
 */
@inject()
export class AskedQuestions {
  constructor(private readonly clock: Clock) {}

  /** The oldest ones go when there are too many. */
  add(ctx: HttpContext, requestId: string): void {
    const { prefix, options } = cookie()
    const held = Object.keys(ctx.request.cookiesList())
      .filter((name) => name.startsWith(prefix))
      .map((name) => ({ name, until: this.#until(ctx, name) }))
      .sort((a, b) => b.until - a.until)
    const until = this.clock.now().getTime() + OAUTH_LIFETIMES.request
    ctx.response.encryptedCookie(nameOf(requestId), until, options)
    for (const { name } of held.slice(MAX_QUESTIONS_PER_BROWSER - 1)) {
      ctx.response.clearCookie(name, options)
    }
  }

  /** Throws `E_REQUEST_NOT_FOUND`, as if the question did not exist. */
  require(ctx: HttpContext, requestId: string): void {
    if (this.#until(ctx, nameOf(requestId)) <= this.clock.now().getTime()) {
      throw new TreeApiError('E_REQUEST_NOT_FOUND')
    }
  }

  /** Once it is answered. */
  remove(ctx: HttpContext, requestId: string): void {
    ctx.response.clearCookie(nameOf(requestId), cookie().options)
  }

  /** 0 for a cookie that this server did not write under that very name. */
  #until({ request }: HttpContext, name: string): number {
    return Number(request.encryptedCookie(name) ?? 0)
  }
}

/** Half of the hash that is stored: the name tells nobody the id, and nobody finds another one. */
const nameOf = (requestId: string) => cookie().prefix + hashSecret(requestId).slice(0, 32)

/**
 * `__Host-` makes browsers refuse one that another subdomain sets. They ask for `Secure`,
 * the path `/` and no domain, so plain http, which is only for a laptop, goes without it.
 */
function cookie() {
  const isHttps = oauthUrls().issuer.startsWith('https:')
  return {
    prefix: isHttps ? '__Host-monkiroots_asking_' : 'monkiroots_asking_',
    options: {
      ...{ path: '/', maxAge: OAUTH_LIFETIMES.request / 1000 },
      ...{ httpOnly: true, sameSite: 'lax' as const },
      // Said both ways: WebKit drops a `Secure` cookie over http, even from this computer.
      secure: isHttps,
    },
  }
}
