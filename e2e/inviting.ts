import type { Browser, BrowserContext, Page } from '@playwright/test'
import { FAMILY, VIEWER_KEY } from './family.ts'
import { expect } from './fixtures.ts'

/**
 * What a device can do with a text, whatever the machine that runs the suite can: share it
 * and copy it, only copy it, or neither. What was handed over stays in the page.
 */
export async function fakeDevice(page: Page, can: 'share' | 'copy' | 'nothing'): Promise<void> {
  await page.addInitScript((can) => {
    const handed: string[] = []
    Object.assign(globalThis, { handed })
    const take = async (text: string) => void handed.push(text)
    Object.defineProperties(navigator, {
      canShare: { value: can === 'share' ? ({ files }: ShareData) => !files : undefined },
      share: { value: can === 'share' ? ({ text }: ShareData) => take(text!) : undefined },
      clipboard: { value: can === 'nothing' ? undefined : { writeText: take } },
    })
  }, can)
}

/** The texts the page handed to the device since it was opened. */
export function handed(page: Page): Promise<string[]> {
  return page.evaluate(() => (globalThis as unknown as { handed: string[] }).handed)
}

/**
 * The message of the last link handed over, and its secret, apart: a test compares the
 * message and never prints the secret, which would leave it in a report.
 */
export async function lastInvitation(page: Page): Promise<{ message: string; secret: string }> {
  const [message, link] = ((await handed(page)).at(-1) ?? '').split('\n')
  const [address, secret] = (link ?? '').split('#')
  expect(new URL(address).pathname).toBe(`${FAMILY.path}/invitacion`)
  expect(secret.length > 20, 'the link has its secret in its fragment').toBe(true)
  return { message, secret }
}

/** Another device, which comes in by a link through the API and answered "not now". */
export async function comeInBy(
  browser: Browser,
  baseURL: string,
  secret: string
): Promise<BrowserContext> {
  // A context of a test starts with the cookies of its file: this device has none.
  const door = await browser.newContext({ storageState: { cookies: [], origins: [] } })
  const response = await door.request.post(`${FAMILY.api}/invitations/redeem`, { data: { secret } })
  expect(response.status()).toBe(200)
  const { cookies } = await door.storageState()
  await door.close()
  return browser.newContext({
    storageState: {
      // WebKit would not send a `Secure` cookie over plain http.
      cookies: cookies.map((cookie) => ({ ...cookie, secure: false })),
      origins: [{ origin: baseURL, localStorage: [{ name: VIEWER_KEY, value: '' }] }],
    },
  })
}
