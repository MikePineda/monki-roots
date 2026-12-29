import type { Page } from '@playwright/test'
import {
  expectLargeTargets,
  expectNoOverflow,
  expectNoSeriousViolations,
} from '../accessibility.ts'
import { FAMILY, UNLOCKED_STATE } from '../family.ts'
import { expect, test } from '../fixtures.ts'
import { tabKey } from '../keyboard.ts'
import { branch, goTo, openMoreOptions } from '../navigation.ts'
import { LANGUAGES, prefer, THEMES } from '../preferences.ts'
import { openThread } from '../thread.ts'
import { sayNotNow } from '../who.ts'

const THREAD = `${FAMILY.path}/tiempo/la-linea`
const BRANCHES = ['fathersFather', 'fathersMother', 'mothersFather', 'mothersMother']

const segment = (page: Page, branch: string) => page.getByTestId(`thread.grandparent.${branch}`)
const persons = (page: Page) => page.getByTestId('thread.person')

/**
 * Scrolls until the person of that generation is the first one below the header. The header
 * stands under the top line of the app and comes once the title has left the view, so the
 * second step is the one that knows where it ends.
 */
async function toTop(page: Page, generation: number) {
  const link = persons(page).nth(generation).getByRole('link')
  for (let step = 0; step < 2; step++) {
    await link.evaluate((link) => {
      const said = (name: string) =>
        parseFloat(document.documentElement.style.getPropertyValue(name)) || 0
      const head = said('--running-head') || said('--frame-top') + 65
      scrollBy(0, link.getBoundingClientRect().top - head - 15)
    })
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    )
  }
}

test.describe('J02 the longest thread', () => {
  test('test_a_relative_follows_the_longest_thread_to_the_oldest_ancestor', async ({ page }) => {
    await page.goto(FAMILY.path)
    await page.getByTestId('unlock.passphrase').locator('input').fill(FAMILY.passphrase)
    await page.getByTestId('unlock.submit').click()
    await sayNotNow(page)
    await goTo(page, 'time', 'thread')

    await expect(page.getByRole('heading', { level: 1 })).toHaveText('El hilo más largo')
    expect(new URL(page.url()).pathname).toBe(THREAD)
    for (const branch of BRANCHES)
      await expect(segment(page, branch)).toHaveText(/\p{L}+.*\d+ gen\./u)
    await expect(segment(page, 'fathersFather')).toHaveAttribute('aria-pressed', 'true')
    // The first ones and the oldest, and how many there are between them.
    await expect(persons(page)).toHaveCount(5)
    await expect(persons(page).last()).toHaveText(/\d+\u00a0a\.\u00a0C\./)
    await page.getByTestId('thread.fold').click()
    await expect(persons(page)).toHaveCount(77)
    const heading = await page.getByTestId('thread.heading').textContent()

    await (await branch(page, 'thread.grandparent', 'mothersMother')).click()
    await expect(page.getByTestId('thread.heading')).not.toHaveText(heading!)
    await expect(persons(page)).not.toHaveCount(77)
    expect(new URL(page.url()).search).toBe('?grandparent=4&whole=1')

    await (await branch(page, 'thread.grandparent', 'fathersFather')).click()
    await expect(persons(page)).toHaveCount(77)
    await openMoreOptions(page)
    await page.getByTestId('thread.ranking.documented').click()
    await expect(page.getByTestId('thread.legend')).toHaveCount(0)
    expect(await persons(page).count()).toBeLessThan(77)
    await page.getByTestId('thread.ranking.total').click()
    await expect(persons(page)).toHaveCount(77)
    await page.keyboard.press('Escape')

    const oldest = persons(page).last()
    await oldest.scrollIntoViewIfNeeded()
    await expect(oldest).toBeInViewport()
    await expect(oldest).toHaveText(/\d+\u00a0a\.\u00a0C\./)

    const separator = page.getByTestId('thread.legend')
    await separator.scrollIntoViewIfNeeded()
    await expect(separator).toBeInViewport()
    await expect(separator).toContainText('Aquí empieza la leyenda')
    const first = persons(page).filter({ has: separator })
    const name = first.locator('.type-name-legendary')
    await expect(name).toBeInViewport()
    expect((await separator.boundingBox())!.y).toBeLessThan((await name.boundingBox())!.y)
    await expect(page.locator('.type-name-legendary').first()).toHaveText(await name.innerText())
  })

  test.describe('on a device that already entered', () => {
    test.use({ storageState: UNLOCKED_STATE })

    test('test_a_shared_line_opens_as_it_was_seen', async ({ page }) => {
      await openThread(page, '?grandparent=1')
      await openMoreOptions(page)
      const second = page.getByTestId('thread.lines').getByRole('button').nth(1)
      await second.click()
      await expect(page).toHaveURL(/\?grandparent=1&line=2$/)
      // The address changes first. The mark and the heading are drawn together.
      await expect(second).toHaveAttribute('aria-pressed', 'true')
      const heading = await page.getByTestId('thread.heading').textContent()

      // Also through the English word.
      await page.goto(page.url().replace('/tiempo/la-linea', '/thread'))

      await expect(page.getByTestId('thread.heading')).toHaveText(heading!)
      await expect(page).toHaveURL(/\/tiempo\/la-linea\?grandparent=1&line=2$/)
    })

    test('test_back_from_a_person_returns_to_the_same_place_of_the_same_line', async ({ page }) => {
      await openThread(page, '?grandparent=1&whole=1&ranking=documented')
      const heading = await page.getByTestId('thread.heading').textContent()
      const row = persons(page).nth(14)
      await toTop(page, 14)
      const scrolled = () => page.evaluate(() => Math.round(scrollY))
      const before = await scrolled()
      expect(before).toBeGreaterThan(1000)
      await row.getByRole('link').click()
      await expect(page.getByTestId('person.header')).toBeVisible()
      await expect.poll(scrolled).toBe(0)

      await page.goBack()
      await expect(page.getByTestId('thread.heading')).toHaveText(heading!)
      await expect(page).toHaveURL(/\/tiempo\/la-linea\?grandparent=1&whole=1&ranking=documented$/)
      await expect.poll(async () => Math.abs((await scrolled()) - before)).toBeLessThanOrEqual(2)
      await expect(row).toBeInViewport()
    })

    test('test_the_header_names_the_generation_and_takes_the_reader_back_to_the_start', async ({
      page,
    }) => {
      await openThread(page)
      const head = page.getByTestId('thread.position')
      await expect(page.getByTestId('thread.toYou')).toHaveCount(0)
      await page.getByTestId('thread.heading').evaluate((heading) => heading.scrollIntoView())
      await expect(page.getByTestId('thread.toYou')).toHaveCount(0)

      for (const generation of [13, 40]) {
        await toTop(page, generation)
        await expect(head).toContainText(`Generación ${generation} de 76`)
        // The row it names is whole below it.
        const [bar, row] = await Promise.all([
          head.locator('> div').boundingBox(),
          persons(page).nth(generation).getByRole('link').boundingBox(),
        ])
        // It stands right under the top line of the app, which does not scroll away.
        const line = (await page.locator('[data-region="top-line"]').boundingBox())!
        expect(line.y).toBe(0)
        expect(Math.abs(bar!.y - (line.y + line.height))).toBeLessThan(1)
        expect(row!.y).toBeGreaterThanOrEqual(bar!.y + bar!.height)
      }
      await page.getByTestId('thread.toYou').click()
      await expect(persons(page).first()).toBeInViewport({ ratio: 1 })
      await expect(persons(page).first().getByRole('link')).toBeFocused()
      await expect(page.getByTestId('thread.toYou')).toHaveCount(0)
    })

    for (const size of ['100%', '200%']) {
      test(`test_tabbing_back_a_row_is_never_under_the_header_at_${size}`, async ({
        page,
        browserName,
      }) => {
        await page.setViewportSize({ width: 390, height: 844 })
        await openThread(page)
        await page.evaluate((text) => (document.documentElement.style.fontSize = text), size)
        const link = (row: number) => persons(page).nth(row).getByRole('link')
        // The row before is just out of sight.
        await toTop(page, 41)
        await expect(page.getByTestId('thread.toYou')).toBeVisible()
        await link(41).evaluate((element) => {
          element.focus({ preventScroll: true })
          scrollBy(0, element.getBoundingClientRect().top)
        })

        for (const row of [40, 39, 38]) {
          await page.keyboard.press(`Shift+${tabKey(browserName)}`)
          await expect(link(row)).toBeFocused()
          await expect
            .poll(async () => {
              const bar = await page.getByTestId('thread.position').locator('> div').boundingBox()
              return (await link(row).boundingBox())!.y - (bar!.y + bar!.height)
            })
            .toBeGreaterThanOrEqual(0)
        }
      })
    }

    for (const language of LANGUAGES) {
      for (const theme of THEMES) {
        test(`test_the_thread_fits_and_is_accessible_${language}_${theme}`, async ({ page }) => {
          await page.setViewportSize({ width: 360, height: 740 })
          await prefer(page, language, theme)
          await openThread(page)
          await expect(page.locator('html')).toHaveAttribute('lang', language)
          await expectNoOverflow(page, 'thread')
          await expectLargeTargets(page)
          await expectNoSeriousViolations(page)

          await toTop(page, 30)
          await expect(page.getByTestId('thread.toYou')).toBeVisible()
          await expectNoOverflow(page, 'thread with its header')
          await expectLargeTargets(page)
          await expectNoSeriousViolations(page)
        })
      }
    }

    test('test_the_thread_at_200_percent_still_fits', async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 })
      await openThread(page)
      await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))

      await expectNoOverflow(page, 'thread')
      await toTop(page, 30)
      await expect(page.getByTestId('thread.toYou')).toBeVisible()
      await expectNoOverflow(page, 'thread with its header')
    })
  })
})
