import { randomBytes } from 'node:crypto'
import type { Browser, BrowserContext, Page } from '@playwright/test'
import { entryFamily, entryKeeperState } from './family.ts'
import { expect } from './fixtures.ts'

/** Whoever keeps the tree of `entryFamily`, on a device of their own, with links made through the API. */
export interface Keeper {
  context: BrowserContext
  /** The address of a new link, and what withdraws it. Never print it: it opens the tree. */
  link(): Promise<{ address: string; withdraw: () => Promise<void> }>
  close(): Promise<void>
}

export async function keeperOf(browser: Browser, project: string): Promise<Keeper> {
  const family = entryFamily(project)
  const context = await browser.newContext({ storageState: entryKeeperState(project) })
  const headers = { 'X-Device-Key': randomBytes(32).toString('base64url') }
  return {
    context,
    link: async () => {
      const made = await context.request.post(`${family.api}/invitations`, { headers, data: {} })
      expect(made.status()).toBe(201)
      const { invitation, secret } = (await made.json()) as {
        invitation: { id: number }
        secret: string
      }
      return {
        address: `${family.path}/invitacion#${secret}`,
        withdraw: async () => {
          const route = `${family.api}/invitations/${invitation.id}`
          const gone = await context.request.delete(route, { headers, data: {} })
          expect(gone.status()).toBe(204)
        },
      }
    },
    close: () => context.close(),
  }
}

/**
 * Neither the address, nor any entry of the history that the browser tells of, nor what is
 * stored or on the page has the secret. It answers yes or no: a report shows no address.
 */
export async function expectNoLink(page: Page, address: string): Promise<void> {
  const [, secret] = address.split('#')
  const isThere = await page.evaluate((secret) => {
    const entries =
      (
        globalThis as { navigation?: { entries(): { url: string | null }[] } }
      ).navigation?.entries() ?? []
    const texts = [
      ...[location.href, document.title, document.documentElement.outerHTML],
      ...entries.map(({ url }) => url ?? ''),
      ...[JSON.stringify(history.state), JSON.stringify({ ...localStorage })],
      JSON.stringify({ ...sessionStorage }),
    ]
    return texts.some((text) => text?.includes(secret))
  }, secret)
  expect(isThere, 'the link is still somewhere').toBe(false)
  expect(page.url().includes('#'), 'the address has a fragment').toBe(false)
}

/** From the address of a link to the question of the name. */
export async function comeInAtItsAddress(page: Page, address: string, side: string) {
  await page.goto(address)
  await page.getByTestId('entry.enter').click()
  await page.getByTestId(`entry.side.${side}`).click()
  await expect(page.getByTestId('entry.title')).toBeFocused()
}

export const typeName = (page: Page, name: string) =>
  page.getByTestId('entry.name.field').locator('input').fill(name)
