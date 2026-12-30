import type { BrowserContext, Locator, Page } from '@playwright/test'
import { expect } from './fixtures.ts'
import { deploySecondBuild } from './second-build.ts'

/**
 * Opens the app as on a later visit: its service worker is in control and has all of the
 * first build. A deploy in the middle of the first download would break that one instead.
 */
export async function openInstalled(page: Page, path: string) {
  await page.goto(path)
  await expect
    .poll(() =>
      page.evaluate(async () => {
        if (navigator.serviceWorker.controller === null) return false
        const { assetGroups } = await (await fetch('/ngsw.json?ngsw-bypass')).json()
        const { urls } = assetGroups.find(({ name }: { name: string }) => name === 'app')
        const saved = await Promise.all(urls.map((url: string) => caches.match(url)))
        return saved.every((response) => response !== undefined)
      })
    )
    .toBe(true)
}

/** A page somebody is using when a deploy arrives: the popup is on screen. Gives the popup. */
export async function openWithNews(
  page: Page,
  context: BrowserContext,
  path: string,
  isReady: Locator
): Promise<Locator> {
  await openInstalled(page, path)
  let arrive: () => void = () => undefined
  const before = new Promise<void>((resolve) => (arrive = resolve))
  await deploySecondBuild(context, { before })
  await page.reload()
  await expect(isReady).toBeAttached()
  await page.keyboard.press('Shift')
  arrive()
  const notice = page.getByTestId('newBuild.notice')
  await expect(notice).toBeVisible()
  return notice
}

/** To the end of the page, also when it grows on the way. */
export async function scrollToTheEnd(page: Page): Promise<void> {
  await expect
    .poll(() =>
      page.evaluate(() => {
        const root = document.documentElement
        scrollTo(0, root.scrollHeight)
        return root.scrollHeight - innerHeight - scrollY
      })
    )
    .toBeLessThan(1)
}

/** The popup is what a finger would touch in its middle: nothing is over it. */
export function isOnTop(notice: Locator): Promise<boolean> {
  return notice.evaluate((element) => {
    const { left, top, width, height } = element.getBoundingClientRect()
    return element.contains(document.elementFromPoint(left + width / 2, top + height / 2))
  })
}

/** Where the last thing of the page ends, the popup and the navigation left out. */
export function endOfThePage(page: Page): Promise<number> {
  return page.evaluate(() => {
    const inside = [...document.querySelectorAll('main :is(a, button, p, li, h2, td)')]
    return Math.max(
      ...inside
        .filter((one) => one.checkVisibility() && !one.closest('.sr-only'))
        .map((one) => one.getBoundingClientRect().bottom)
    )
  })
}
