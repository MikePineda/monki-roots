import { createHash } from 'node:crypto'
import type { BrowserContext, Page } from '@playwright/test'

/**
 * A deploy, as a browser sees it: from now on the server has another manifest and
 * another shell, which carries a mark. Everything else is the same files, so it needs
 * no second build of the app. Gives how often somebody asked for the manifest.
 *
 * The requests are the service worker's: `page.route` would not see them.
 */
export async function deploySecondBuild(
  context: BrowserContext,
  { before = Promise.resolve() }: { before?: Promise<void> } = {}
): Promise<{ looks: () => number }> {
  let looks = 0
  const shell = async (html: string) => html.replace('<head>', '<head><meta name="second-build">')
  await context.route(/\/index\.html(?:\?|$)/, async (route) => {
    const response = await route.fetch()
    await route.fulfill({ response, body: await shell(await response.text()) })
  })
  await context.route(/\/ngsw\.json(?:\?|$)/, async (route) => {
    looks++
    await before
    const index = await context.request.get('/index.html')
    const response = await route.fetch()
    const manifest = await response.json()
    manifest.hashTable['/index.html'] = createHash('sha1')
      .update(await shell(await index.text()))
      .digest('hex')
    await route.fulfill({ response, json: manifest })
  })
  return { looks: () => looks }
}

/** The page on screen is the one of the second build. */
export const isSecondBuild = (page: Page) =>
  page.evaluate(() => document.querySelector('meta[name="second-build"]') !== null)
