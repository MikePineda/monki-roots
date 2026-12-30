import type { Locator, Page } from '@playwright/test'
import { expectNoOverflow } from '../accessibility.ts'
import { FAMILY, UNLOCKED_STATE } from '../family.ts'
import { expect, test } from '../fixtures.ts'
import { openSearch } from '../navigation.ts'

/** Every page with an `rt-running-head`, and the column that it says the place in. */
const PAGES: {
  name: string
  open: (page: Page) => Promise<void>
  column: (page: Page) => Locator
}[] = [
  {
    name: 'the line',
    open: async (page) => {
      await page.goto(`${FAMILY.path}/tiempo/la-linea?whole=1`)
      await expect(page.getByTestId('thread.event').first()).toBeAttached()
    },
    // The card of the list: its rows stand 16px inside it.
    column: (page) => page.locator('rt-card:has(> div [rt-thread])'),
  },
  {
    name: 'a person',
    open: async (page) => {
      await page.goto(FAMILY.path)
      await openSearch(page)
      await page.getByTestId('search.field').locator('input').fill('yortu tarna')
      await page.getByTestId('people.person').first().click()
      await expect(page.getByTestId('person.family')).toBeVisible()
    },
    column: (page) => page.locator('rt-split[data-kind="person"]'),
  },
]

const bar = (page: Page) => page.locator('rt-running-head[data-shown] > div')

/** To the end of the page and a little back: the heading is far above either way. */
const scrollDown = (page: Page) =>
  page.evaluate(() => scrollTo(0, Math.min(1500, document.documentElement.scrollHeight)))

test.describe('the running head', () => {
  test.use({ storageState: UNLOCKED_STATE })

  for (const { name, open, column } of PAGES) {
    test(`test_on_a_desktop_it_has_the_edges_of_its_column: ${name}`, async ({ page }) => {
      // A low window, so that every page scrolls past its heading.
      await page.setViewportSize({ width: 1440, height: 500 })
      await open(page)
      for (const text of ['', '200%']) {
        await page.evaluate((size) => (document.documentElement.style.fontSize = size), text)
        for (const width of [1024, 1440, 1920]) {
          await page.setViewportSize({ width, height: 500 })
          await scrollDown(page)
          await expect(bar(page)).toBeVisible()
          const message = `${width} px, text ${text || '100%'}`
          await expect(async () => {
            const [head, over] = [
              (await bar(page).boundingBox())!,
              (await column(page).boundingBox())!,
            ]
            const line = (await page.locator('rt-app-frame header').boundingBox())!
            expect(Math.abs(head.x - over.x), `${message}: left`).toBeLessThan(0.5)
            expect(
              Math.abs(head.x + head.width - over.x - over.width),
              `${message}: right`
            ).toBeLessThan(0.5)
            expect(Math.abs(head.y - line.y - line.height), `${message}: top`).toBeLessThan(1)
          }).toPass()
          await expectNoOverflow(page, message)
        }
      }
    })

    test(`test_on_a_phone_it_goes_from_edge_to_edge: ${name}`, async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 500 })
      await open(page)
      await page.setViewportSize({ width: 390, height: 500 })
      await scrollDown(page)
      await expect(bar(page)).toBeVisible()
      const width = await page.evaluate(() => document.documentElement.clientWidth)
      const head = (await bar(page).boundingBox())!
      expect([head.x, head.width]).toEqual([0, width])
    })
  }
})
