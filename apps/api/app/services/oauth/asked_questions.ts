import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import { MAX_QUESTIONS_PER_BROWSER, OAUTH_LIFETIMES } from '#domain/oauth/limits'
import { hashSecret } from '#domain/oauth/secrets'
import { TreeApiError } from '#exceptions/tree_api_error'
import { Clock } from '#services/clock'
import { oauthUrls } from '#services/oauth/oauth_urls'

interface AskedQuestion {
  hash: string
  /** Epoch milliseconds. */
  until: number
}

/**
 * The questions that a browser was sent to `authorize` with and has not answered, in one
 * encrypted cookie. Without it, whoever sends somebody the address of a consent page of
 * their own gets their tree. `Lax` and not `Strict`: `authorize` is reached from the chat
 * app, and a second question has to find the first one or that one could not be answered.
 */
@inject()
export class AskedQuestions {
  constructor(private readonly clock: Clock) {}

  add(ctx: HttpContext, requestId: string): void {
    const until = this.clock.now().getTime() + OAUTH_LIFETIMES.request
    const questions = [...this.#read(ctx), { hash: hashSecret(requestId), until }]
    this.#write(ctx, questions.slice(-MAX_QUESTIONS_PER_BROWSER))
  }

  /** Throws `E_REQUEST_NOT_FOUND`, as if the question did not exist. */
  require(ctx: HttpContext, requestId: string): void {
    const hash = hashSecret(requestId)
    if (!this.#read(ctx).some((question) => question.hash === hash)) {
      throw new TreeApiError('E_REQUEST_NOT_FOUND')
    }
  }

  /** Once it is answered. */
  remove(ctx: HttpContext, requestId: string): void {
    const hash = hashSecret(requestId)
    this.#write(
      ctx,
      this.#read(ctx).filter((question) => question.hash !== hash)
    )
  }

  #write({ response }: HttpContext, questions: AskedQuestion[]): void {
    const { name, options } = cookie()
    if (questions.length === 0) response.clearCookie(name, options)
    else response.encryptedCookie(name, questions, options)
  }

  /** Only this server can have written what decrypts, so its shape is not doubted. */
  #read({ request }: HttpContext): AskedQuestion[] {
    const questions: AskedQuestion[] = request.encryptedCookie(cookie().name) ?? []
    const now = this.clock.now().getTime()
    return questions.filter(({ until }) => until > now)
  }
}

/**
 * `__Host-` makes browsers refuse one that another subdomain sets. They ask for `Secure`,
 * the path `/` and no domain, so plain http, which is only for a laptop, goes without it.
 */
function cookie() {
  const isHttps = oauthUrls().issuer.startsWith('https:')
  return {
    name: isHttps ? '__Host-monkiroots_asking' : 'monkiroots_asking',
    options: {
      ...{ path: '/', maxAge: OAUTH_LIFETIMES.request / 1000 },
      ...{ httpOnly: true, sameSite: 'lax' as const },
      // Said both ways: WebKit drops a `Secure` cookie over http, even from this computer.
      secure: isHttps,
    },
  }
}
