import type { Page } from '@playwright/test'
import {
  expectLargeTargets,
  expectNoOverflow,
  expectNoSeriousViolations,
} from '../accessibility.ts'
import { FAMILY, UNLOCKED_STATE } from '../family.ts'
import { expect, test } from '../fixtures.ts'

const LANGUAGES = ['es', 'en'] as const
const THEMES = ['light', 'dark'] as const

/** What the device keeps of the tree: IndexedDB records and localStorage keys. */
const kept = (page: Page) =>
  page.evaluate(async () => {
    const databases = await indexedDB.databases()
    const records: unknown[] = []
    for (const { name } of databases) {
      if (!name?.startsWith('monkiroots')) continue
      const database = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open(name)
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error)
      })
      for (const store of database.objectStoreNames) {
        records.push(
          ...(await new Promise<IDBValidKey[]>((resolve, reject) => {
            const request = database.transaction(store).objectStore(store).getAllKeys()
            request.onsuccess = () => resolve(request.result)
            request.onerror = () => reject(request.error)
          }))
        )
      }
      database.close()
    }
    return {
      records,
      trees: localStorage.getItem('monkiroots:trees'),
      viewers: Object.keys(localStorage).filter((key) => key.includes('viewer')),
    }
  })

/** Chosen before the app starts, as on a later visit. */
async function prefer(page: Page, language: string, theme: string) {
  await page.addInitScript(
    ([lang, look]) => {
      localStorage.setItem('monkiroots:language', lang)
      localStorage.setItem('monkiroots:theme', look)
    },
    [language, theme]
  )
}

async function openLocked(page: Page) {
  await page.goto(FAMILY.path)
  await expect(page.getByTestId('unlock.name')).toHaveText(FAMILY.name)
}

async function openCover(page: Page) {
  await page.goto(FAMILY.path)
  await expect(page.getByTestId('cover.fact')).toBeVisible()
  await expect(page.getByTestId('cover.river')).toBeVisible()
}

async function answerUnlock(page: Page, status: number, headers: Record<string, string> = {}) {
  await page.route('**/unlock', (route) => route.fulfill({ status, headers, json: {} }))
  await page.getByTestId('unlock.passphrase').locator('input').fill('pan duro')
  await page.getByTestId('unlock.submit').click()
  await expect(page.getByTestId('unlock.passphrase').locator('strong')).toBeVisible()
}

test.describe('J01 unlock and cover', () => {
  test('test_a_relative_unlocks_the_tree_sees_the_cover_and_closes_it', async ({ page }) => {
    const passphrase = page.getByTestId('unlock.passphrase').locator('input')
    await openLocked(page)

    await passphrase.fill('pan duro')
    await page.getByTestId('unlock.submit').click()
    await expect(page.getByText('Esa no es la frase.')).toBeVisible()
    await expect(passphrase).toBeFocused()

    await passphrase.fill(FAMILY.passphrase)
    await passphrase.press('Enter')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tu árbol en números')
    await expect(page.getByTestId('cover.ancestors').locator('dd')).toHaveText('384')
    await expect(page.getByTestId('cover.generations').locator('dd')).toHaveText('76')
    await expect(page.getByTestId('cover.oldest').locator('dd')).toHaveText(/\d+\u00a0a\.\u00a0C\./)
    await expect(page.getByTestId('cover.fact')).toBeVisible()
    expect(new URL(page.url()).pathname).toBe(FAMILY.path)

    await page.reload()
    await expect(page.getByTestId('cover.generations').locator('dd')).toHaveText('76')
    await expect.poll(async () => (await kept(page)).records).toHaveLength(1)
    expect((await kept(page)).trees).toContain(FAMILY.name)

    await page.goto('/')
    await page.getByRole('link', { name: FAMILY.name }).click()
    await expect(page.getByTestId('cover.tree')).toHaveText(FAMILY.name)

    await page.getByTestId('nav.more').click()
    await page.getByTestId('more.close').click()
    await expect(page.getByTestId('unlock.name')).toHaveText(FAMILY.name)
    expect(await kept(page)).toEqual({ records: [], trees: null, viewers: [] })

    await page.reload()
    await expect(page.getByTestId('unlock.name')).toBeVisible()
    await expect(page.getByTestId('cover.tree')).toHaveCount(0)
  })

  test('test_an_unknown_tree_is_not_found', async ({ page }) => {
    await page.goto('/t/nobody-here')

    await expect(page.getByRole('heading', { level: 1 })).toHaveText('No encontramos ese árbol')
    await expectNoSeriousViolations(page)
  })

  // The answers of the API are made up here, out of the service worker's reach.
  test.describe('unlock screen', () => {
    test.use({ serviceWorkers: 'block' })
    for (const language of LANGUAGES) {
      for (const theme of THEMES) {
        test(`test_the_unlock_screen_fits_and_is_accessible_${language}_${theme}`, async ({
          page,
        }) => {
          await page.setViewportSize({ width: 360, height: 740 })
          await prefer(page, language, theme)
          await openLocked(page)
          await expect(page.locator('html')).toHaveAttribute('lang', language)
          await expectNoOverflow(page, 'idle')
          await expectLargeTargets(page)
          await expectNoSeriousViolations(page)

          await answerUnlock(page, 401)
          await expectNoOverflow(page, 'wrong')
          await expectNoSeriousViolations(page)

          await page.unroute('**/unlock')
          await answerUnlock(page, 429, { 'Retry-After': '48' })
          await expect(page.getByTestId('unlock.submit')).toBeDisabled()
          await expectNoOverflow(page, 'limited')
          await expectNoSeriousViolations(page)
        })
      }
    }
  })

  test.describe('on a device that already entered', () => {
    test.use({ storageState: UNLOCKED_STATE })

    for (const language of LANGUAGES) {
      for (const theme of THEMES) {
        test(`test_the_cover_fits_and_is_accessible_${language}_${theme}`, async ({ page }) => {
          await page.setViewportSize({ width: 360, height: 740 })
          await prefer(page, language, theme)
          await openCover(page)
          await expect(page.locator('html')).toHaveAttribute('lang', language)
          await expectNoOverflow(page, 'cover')
          await expectLargeTargets(page)
          await expectNoSeriousViolations(page)

          await page.getByTestId('nav.more').click()
          await expect(page.getByTestId('more.close')).toBeVisible()
          await expectNoOverflow(page, 'more')
          await expectLargeTargets(page)
          await expectNoSeriousViolations(page)
        })
      }
    }

    test('test_text_at_200_percent_still_fits', async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 })
      await openCover(page)
      await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))
      await expectNoOverflow(page, 'cover')

      await page.getByTestId('nav.more').click()
      await page.getByTestId('more.close').scrollIntoViewIfNeeded()
      await expectNoOverflow(page, 'more')
    })

    test('test_the_sheet_keeps_the_focus_and_gives_it_back', async ({ page }) => {
      await openCover(page)
      await page.getByTestId('nav.more').click()
      const dialog = page.getByRole('dialog', { name: 'Más' })
      await expect(dialog).toBeVisible()
      const inside = () =>
        dialog.evaluate(
          (element) => element.contains(document.activeElement) && document.hasFocus()
        )

      for (let press = 0; press < 12; press++) {
        expect(await inside(), `after ${press} tabs`).toBe(true)
        await page.keyboard.press(press < 8 ? 'Tab' : 'Shift+Tab')
      }
      await page.keyboard.press('Escape')

      await expect(dialog).toBeHidden()
      await expect(page.getByTestId('nav.more')).toBeFocused()

      await page.getByTestId('nav.more').click()
      await expect(dialog).toBeVisible()
      await page.mouse.click(100, 40)
      await expect(dialog).toBeHidden()
    })

    test('test_the_cover_opens_without_network', async ({ page, context, browserName }) => {
      await openCover(page)
      await expect.poll(async () => (await kept(page)).records).toHaveLength(1)
      // The service worker can take over once it has saved the app itself.
      const isSaved = () =>
        page.evaluate(async () => {
          const scripts = performance.getEntriesByType('resource').map(({ name }) => name)
          const app = ['/index.html', ...scripts.filter((url) => url.endsWith('.js'))]
          const saved = await Promise.all(app.map((url) => caches.match(url)))
          return navigator.serviceWorker.controller !== null && saved.every(Boolean)
        })
      if (browserName === 'webkit') {
        // No service worker there (playwright.config.ts): only the API goes away.
        await context.route('**/api/**', (route) => route.abort())
      } else {
        await expect.poll(isSaved, { timeout: 15_000 }).toBe(true)
        await context.setOffline(true)
      }
      await page.reload()

      await expect(page.getByTestId('cover.generations').locator('dd')).toHaveText('76')
      await expect(page.getByTestId('cover.stale')).toBeVisible()
    })
  })
})
