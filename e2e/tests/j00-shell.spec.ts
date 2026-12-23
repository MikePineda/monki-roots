import { readFileSync } from 'node:fs'
import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { expect, test } from '../fixtures.ts'

const { version } = JSON.parse(
  readFileSync(new URL('../../package.json', import.meta.url), 'utf8')
) as { version: string }

const background = (page: Page) =>
  page.evaluate(() => getComputedStyle(document.body).backgroundColor)

async function openShell(page: Page) {
  await page.goto('/')
  await expect(page.getByTestId('home.health.version')).toBeVisible()
}

test.describe('J00 shell', () => {
  test('test_shell_loads_and_shows_the_api_version', async ({ page }) => {
    await openShell(page)

    await expect(page.getByRole('heading', { level: 1 })).toHaveText('monki-roots')
    await expect(page.getByTestId('home.health.version')).toContainText(version)
    await expect(page.getByTestId('home.health.sha')).toContainText('dev')
  })

  test('test_shell_shows_an_error_and_recovers_when_the_api_is_degraded', async ({ page }) => {
    await page.route('**/api/health', (route) =>
      route.fulfill({ status: 503, json: { status: 'degraded' } })
    )
    await page.goto('/')
    await expect(page.getByTestId('home.health.error')).toBeVisible()

    await page.unroute('**/api/health')
    await page.getByTestId('home.health.retry').click()

    await expect(page.getByTestId('home.health.version')).toContainText(version)
  })

  test('test_theme_toggle_changes_the_theme_and_survives_a_reload', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' })
    await openShell(page)
    const light = await background(page)

    await page.getByTestId('shell.theme.dark').click()

    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    const dark = await background(page)
    expect(dark).not.toBe(light)

    await page.reload()
    await expect(page.getByTestId('shell.theme.dark')).toHaveAttribute('aria-pressed', 'true')
    expect(await background(page)).toBe(dark)
  })

  test('test_system_theme_follows_the_device', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' })
    await openShell(page)
    const light = await background(page)

    await page.emulateMedia({ colorScheme: 'dark' })

    expect(await background(page)).not.toBe(light)
  })

  test('test_language_toggle_changes_the_copy', async ({ page }) => {
    await openShell(page)
    await expect(page.getByRole('heading', { level: 2 })).toHaveText('Estado del servidor')

    await page.getByTestId('shell.language.en').click()

    await expect(page.getByRole('heading', { level: 2 })).toHaveText('Server status')
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  })

  test('test_no_horizontal_overflow_at_360_px', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 })
    await openShell(page)

    for (const language of ['es', 'en']) {
      await page.getByTestId(`shell.language.${language}`).click()
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth
      )
      expect(overflow, language).toBeLessThanOrEqual(0)
    }
  })

  for (const theme of ['light', 'dark'] as const) {
    test(`test_axe_finds_no_serious_violations_in_the_${theme}_theme`, async ({ page }) => {
      await openShell(page)
      await page.getByTestId(`shell.theme.${theme}`).click()

      const { violations } = await new AxeBuilder({ page }).analyze()

      const serious = violations.filter(
        ({ impact }) => impact === 'serious' || impact === 'critical'
      )
      expect(serious.map(({ id, nodes }) => `${id}: ${nodes[0]?.html}`)).toEqual([])
    })
  }

  test('test_kit_page_is_not_in_the_production_build', async ({ page }) => {
    await page.goto('/__kit')

    await expect(page.getByTestId('home.health.version')).toBeVisible()
    expect(new URL(page.url()).pathname).toBe('/')
  })
})
