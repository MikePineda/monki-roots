import type { HttpContext } from '@adonisjs/core/http'
import { API_PREFIX } from '@monkiroots/shared'
import { OAUTH_LIFETIMES } from '#domain/oauth/limits'
import { newSecret, SECRET_PREFIXES } from '#domain/oauth/secrets'

export const ASKING_COOKIE = 'monkiroots_asking'

/**
 * Ties a question to the browser that an assistant opened: without it, whoever sends
 * somebody the address of a consent page of their own gets their tree. `Lax` and not
 * `Strict`: `authorize` is reached from the chat app, and a second question has to find
 * the cookie of the first one or that one could not be answered any more.
 */
export function rememberBrowser(ctx: HttpContext): string {
  const id = browserOf(ctx) ?? newSecret('browser')
  ctx.response.encryptedCookie(ASKING_COOKIE, id, {
    ...{ path: API_PREFIX, maxAge: OAUTH_LIFETIMES.request / 1000 },
    ...{ httpOnly: true, sameSite: 'lax' },
  })
  return id
}

/** `null` for a browser that no assistant opened lately. */
export function browserOf({ request }: HttpContext): string | null {
  const id: unknown = request.encryptedCookie(ASKING_COOKIE)
  return typeof id === 'string' && id.startsWith(SECRET_PREFIXES.browser) ? id : null
}
