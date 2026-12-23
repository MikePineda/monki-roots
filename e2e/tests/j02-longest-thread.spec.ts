import type { Page } from '@playwright/test'
import {
  expectLargeTargets,
  expectNoOverflow,
  expectNoSeriousViolations,
} from '../accessibility.ts'
import { FAMILY, UNLOCKED_STATE } from '../family.ts'
import { expect, test } from '../fixtures.ts'
import { LANGUAGES, prefer, THEMES } from '../preferences.ts'

const THREAD = `${FAMILY.path}/hilo`
const BRANCHES = ['fathersFather', 'fathersMother', 'mothersFather', 'mothersMother']

const segment = (page: Page, branch: string) => page.getByTestId(`thread.grandparent.${branch}`)
const persons = (page: Page) => page.getByTestId('thread.person')

async function openThread(page: Page, query = '') {
  await page.goto(`${THREAD}${query}`)
  await expect(page.getByTestId('thread.line')).toBeVisible()
  await expect(page.getByTestId('thread.event').first()).toBeAttached()
}

test.describe('J02 the longest thread', () => {
  test('test_a_relative_follows_the_longest_thread_to_the_oldest_ancestor', async ({ page }) => {
    await page.goto(FAMILY.path)
    await page.getByTestId('unlock.passphrase').locator('input').fill(FAMILY.passphrase)
    await page.getByTestId('unlock.submit').click()
    await page.getByRole('link', { name: 'El hilo' }).click()

    await expect(page.getByRole('heading', { level: 1 })).toHaveText('El hilo más largo')
    expect(new URL(page.url()).pathname).toBe(THREAD)
    for (const branch of BRANCHES)
      await expect(segment(page, branch)).toHaveText(/\p{L}+.*\d+ gen\./u)
    await expect(segment(page, 'fathersFather')).toHaveAttribute('aria-pressed', 'true')
    await expect(persons(page)).toHaveCount(77)
    const heading = await page.getByTestId('thread.heading').textContent()

    await segment(page, 'mothersMother').click()
    await expect(page.getByTestId('thread.heading')).not.toHaveText(heading!)
    await expect(persons(page)).not.toHaveCount(77)
    expect(new URL(page.url()).search).toBe('?grandparent=4')

    await segment(page, 'fathersFather').click()
    await expect(persons(page)).toHaveCount(77)
    await page.getByTestId('thread.ranking.documented').click()
    await expect(page.getByTestId('thread.legend')).toHaveCount(0)
    expect(await persons(page).count()).toBeLessThan(77)
    await page.getByTestId('thread.ranking.total').click()
    await expect(persons(page)).toHaveCount(77)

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
    await expect(page.locator('.type-name-legendary').nth(1)).toHaveText(await name.innerText())
  })

  test.describe('on a device that already entered', () => {
    test.use({ storageState: UNLOCKED_STATE })

    test('test_a_shared_line_opens_as_it_was_seen', async ({ page }) => {
      await openThread(page, '?grandparent=1')
      await page.getByTestId('thread.lines').getByRole('button').nth(1).click()
      await expect(page).toHaveURL(/\?grandparent=1&line=2$/)
      const heading = await page.getByTestId('thread.heading').textContent()

      // Also through the English word.
      await page.goto(page.url().replace('/hilo', '/thread'))

      await expect(page.getByTestId('thread.heading')).toHaveText(heading!)
      await expect(page).toHaveURL(/\/hilo\?grandparent=1&line=2$/)
    })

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
        })
      }
    }

    test('test_the_thread_at_200_percent_still_fits', async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 })
      await openThread(page)
      await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))

      await expectNoOverflow(page, 'thread')
    })
  })
})
