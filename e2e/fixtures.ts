import { test as base, expect } from '@playwright/test'

/**
 * `test` with a guard: a request to any host but the app under test fails the
 * test. In WebKit it also takes `Secure` off the cookies of the tree: the
 * production build sets it, and WebKit drops such a cookie over plain http,
 * even from 127.0.0.1.
 */
export const test = base.extend<{ localOnly: void; cookiesOverHttp: void }>({
  cookiesOverHttp: [
    async ({ context, browserName }, use) => {
      if (browserName === 'webkit') {
        await context.route(
          /\/api\/v1\/trees\/[^/]+\/(?:unlock|lock|invitations\/redeem)$/,
          async (route) => {
            const response = await route.fetch()
            const cookies = await context.cookies()
            await context.clearCookies()
            if (!route.request().url().endsWith('/lock')) {
              await context.addCookies(cookies.map((cookie) => ({ ...cookie, secure: false })))
            }
            const { 'set-cookie': _, ...headers } = response.headers()
            await route.fulfill({ response, headers })
          }
        )
      }
      await use()
    },
    { auto: true },
  ],
  localOnly: [
    async ({ context, baseURL }, use) => {
      const blocked: string[] = []
      await context.route(
        (url) => url.origin !== baseURL && url.protocol.startsWith('http'),
        (route) => {
          blocked.push(new URL(route.request().url()).host)
          return route.abort()
        }
      )
      await use()
      expect(blocked, 'requests to other hosts').toEqual([])
    },
    { auto: true },
  ],
})

export { expect }
