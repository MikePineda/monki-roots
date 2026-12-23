import { test as base, expect } from '@playwright/test'

/** `test` with a guard: a request to any host but the app under test fails the test. */
export const test = base.extend<{ localOnly: void }>({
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
