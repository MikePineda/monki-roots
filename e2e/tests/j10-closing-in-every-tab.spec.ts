import { FAMILY, UNLOCKED_STATE } from '../family.ts'
import { expect, test } from '../fixtures.ts'
import { kept } from '../kept.ts'

test.describe('J10 closing a tree', () => {
  test.use({ storageState: UNLOCKED_STATE })

  test('test_a_tree_closed_in_one_tab_is_closed_in_the_other', async ({ page: here, context }) => {
    const there = await context.newPage()
    for (const page of [here, there]) {
      await page.goto(FAMILY.path)
      await expect(page.getByTestId('cover.generations')).toBeVisible()
    }
    await there.getByTestId('nav').getByRole('link', { name: 'Buscar' }).click()
    await there.getByTestId('search.field').locator('input').fill('glim')
    await expect(there.getByTestId('people.person').first()).toBeVisible()
    await expect.poll(async () => (await kept(there)).records).toHaveLength(1)

    const home = await context.newPage()
    await home.goto('/')
    const listed = home.getByRole('link', { name: FAMILY.name })
    await expect(listed).toBeVisible()

    await here.getByTestId('nav.more').click()
    await here.getByTestId('more.close').click()

    for (const page of [here, there]) {
      await expect(page.getByTestId('unlock.name')).toHaveText(FAMILY.name)
      await expect(page.getByTestId('people.person')).toHaveCount(0)
      await expect.poll(() => kept(page)).toEqual({ records: [], trees: null, viewers: [] })
    }
    await expect(home.getByTestId('home.empty')).toBeVisible()
    await expect(listed).toHaveCount(0)
    // Neither the browser's own copy of the entry has what was typed.
    expect(await there.evaluate(() => JSON.stringify(history.state))).not.toContain('glim')
  })

  test('test_closing_empties_the_cache_of_the_browser_but_keeps_the_app', async ({
    browser,
    browserName,
  }) => {
    test.skip(browserName === 'webkit', 'No service worker there (playwright.config.ts)')
    // Its own context: the routes of the fixtures turn the HTTP cache off.
    const context = await browser.newContext({ storageState: UNLOCKED_STATE })
    try {
      const page = await context.newPage()
      await page.goto(FAMILY.path)
      await expect(page.getByTestId('cover.generations')).toBeVisible()
      const script = await page.evaluate(
        () => document.querySelector<HTMLScriptElement>('script[src]')!.src
      )
      const isAppSaved = () =>
        page.evaluate(
          async (url) =>
            navigator.serviceWorker.controller !== null &&
            (await caches.match('/index.html')) !== undefined &&
            (await caches.match(url)) !== undefined,
          script
        )
      await expect.poll(isAppSaved, { timeout: 15_000 }).toBe(true)
      // Past the service worker, so what answers is the cache of the browser.
      const cached = (cache: RequestCache) =>
        page.evaluate(
          ([url, mode]) =>
            fetch(`${url}?ngsw-bypass`, { cache: mode as RequestCache, mode: 'same-origin' }).then(
              ({ ok }) => ok,
              () => false
            ),
          [script, cache]
        )
      expect(await cached('default')).toBe(true)
      expect(await cached('only-if-cached')).toBe(true)

      await page.getByTestId('nav.more').click()
      await page.getByTestId('more.close').click()
      await expect(page.getByTestId('unlock.name')).toHaveText(FAMILY.name)

      await expect.poll(() => cached('only-if-cached')).toBe(false)
      expect(await isAppSaved()).toBe(true)
      await context.setOffline(true)
      await page.goto('/')
      await expect(page.getByTestId('home.empty')).toBeVisible()
    } finally {
      await context.close()
    }
  })
})
