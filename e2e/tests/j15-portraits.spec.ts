import type { Locator, Page } from '@playwright/test'
import {
  expectLargeTargets,
  expectNoOverflow,
  expectNoSeriousViolations,
} from '../accessibility.ts'
import { FAMILY, UNLOCKED_STATE } from '../family.ts'
import { expect, test } from '../fixtures.ts'
import { kept } from '../kept.ts'
import { closeTheTree } from '../navigation.ts'
import { LANGUAGES, prefer, THEMES } from '../preferences.ts'
import { openThread } from '../thread.ts'

const PORTRAITS = `${FAMILY.api}/portraits`

const rows = (page: Page) => page.getByTestId('thread.person')
const face = (page: Page) => page.getByTestId('person.portrait')
const idOf = async (row: Locator) =>
  (await row.getByRole('link').getAttribute('href'))!.split('/').at(-1)!

/** Who has a portrait, as the server says it, with the address of each image. */
async function addresses(page: Page): Promise<Map<string, string>> {
  const { portraits } = (await (await page.request.get(PORTRAITS)).json()) as {
    portraits: { personId: string; version: string }[]
  }
  return new Map(
    portraits.map(({ personId, version }) => [
      personId,
      `${PORTRAITS}/${encodeURIComponent(personId)}?v=${version}`,
    ])
  )
}

/** Every image of a person that is asked for from now on, by path and query. */
function askedImages(page: Page): string[] {
  const asked: string[] = []
  page.on('request', (request) => {
    const { pathname, search } = new URL(request.url())
    if (pathname.startsWith(`${PORTRAITS}/`)) asked.push(pathname + search)
  })
  return asked
}

/** The image is there and decoded, not only its frame. */
async function expectDrawn(image: Locator) {
  await expect(image).toBeVisible()
  await expect
    .poll(() => image.evaluate((element: HTMLImageElement) => element.naturalWidth))
    .toBe(240)
}

/** The first rows of the thread with a portrait and without one, after the viewer's own. */
async function rowsWithAndWithout(page: Page) {
  const known = await addresses(page)
  const people = await rows(page).all()
  const ids = await Promise.all(people.map(idOf))
  const at = (has: boolean) => ids.findIndex((id, row) => row > 0 && known.has(id) === has)
  expect(at(true)).toBeGreaterThan(0)
  expect(at(false)).toBeGreaterThan(0)
  return { known, ids, withOne: rows(page).nth(at(true)), without: rows(page).nth(at(false)) }
}

/** Opens the page of the first ancestor of the thread who has a portrait. */
async function openPortrayed(page: Page) {
  await openThread(page)
  const { withOne } = await rowsWithAndWithout(page)
  await withOne.getByRole('link').click()
  await expect(page.getByTestId('person.family')).toBeVisible()
  await expectDrawn(face(page).getByRole('img'))
}

test.describe('J15 the portraits', () => {
  test.use({ storageState: UNLOCKED_STATE })

  test('test_a_relative_sees_the_faces_of_the_thread_and_enlarges_one', async ({ page }) => {
    const asked = askedImages(page)
    await openThread(page)
    const { known, ids, withOne, without } = await rowsWithAndWithout(page)
    await withOne.scrollIntoViewIfNeeded()
    await expectDrawn(withOne.locator('img'))
    await expect(rows(page).locator('img')).toHaveCount(ids.filter((id) => known.has(id)).length)
    await expect(without.locator('img')).toHaveCount(0)
    // The viewer is living and in the pack: the server keeps it to itself.
    expect(known.has(ids[0])).toBe(false)

    // Names begin at the same edge, chevrons end at the same one, and the row is no taller.
    const [one, other] = await Promise.all(
      [withOne, without].map(async (row) => ({
        name: (await row.locator('.type-name-row').boundingBox())!.x,
        chevron: (await row.locator('rt-icon').boundingBox())!.x,
      }))
    )
    expect(one).toEqual(other)
    const box = (await withOne.locator('img').boundingBox())!
    expect([Math.round(box.width), Math.round(box.height)]).toEqual([40, 50])

    const name = await withOne.locator('.type-name-row').innerText()
    await withOne.getByRole('link').click()
    await expectDrawn(face(page).getByRole('img', { name: `Retrato de ${name}` }))
    const address = page.url()
    await face(page).click()
    const sheet = page.getByRole('dialog', { name })
    await expectDrawn(sheet.getByRole('img', { name: `Retrato de ${name}` }))
    expect(page.url()).toBe(address)
    await expect(page).toHaveTitle(`Persona · ${FAMILY.name}`)
    await page.keyboard.press('Escape')
    await expect(sheet).toBeHidden()
    await expect(face(page)).toBeFocused()

    expect(asked.length).toBeGreaterThan(0)
    expect(asked.filter((one) => ![...known.values()].includes(one))).toEqual([])
  })

  test('test_a_person_without_a_portrait_causes_no_image_request_of_their_own', async ({
    page,
  }) => {
    await openThread(page)
    const { known, without } = await rowsWithAndWithout(page)
    const person = await without.getByRole('link').getAttribute('href')
    await page.goto('/')
    const asked = askedImages(page)
    const index = page.waitForResponse((response) => response.url().endsWith(PORTRAITS))
    await page.goto(person!)
    await index
    await expect(page.getByTestId('person.family')).toBeVisible()
    await page.waitForLoadState('networkidle')

    await expect(page.locator('rt-portrait')).toHaveCount(0)
    await expect(face(page)).toHaveCount(0)
    // Their family has faces: only portraits the server has are asked for.
    expect(asked.filter((one) => ![...known.values()].includes(one))).toEqual([])
  })

  test('test_a_search_and_the_fan_show_the_faces_they_have', async ({ page }) => {
    const known = await addresses(page)
    await page.goto(`${FAMILY.path}/buscar`)
    await page.getByTestId('search.field').locator('input').fill('zandrobar')
    const people = page.getByTestId('people.person')
    await page.getByTestId('search.all').click()
    await expect(people.nth(9)).toBeVisible()
    const hrefs = await people.evaluateAll((links) => links.map((one) => one.getAttribute('href')!))
    const portrayed = hrefs.map((href) => known.has(href.split('/').at(-1)!))
    expect(new Set(portrayed).size).toBe(2)
    for (const [at, has] of portrayed.entries()) {
      await expect(people.nth(at).locator('img')).toHaveCount(has ? 1 : 0)
    }
    await expectDrawn(people.nth(portrayed.indexOf(true)).locator('img'))
    const edges = await people.evaluateAll((links) =>
      links.map(
        (one) =>
          one.querySelector('.type-name-row, .type-name-legendary')!.getBoundingClientRect().x
      )
    )
    expect(new Set(edges).size).toBe(1)

    await page.goto(`${FAMILY.path}/mi-gente/abanico`)
    await expect(page.locator('[data-position="4"]')).toBeVisible()
    const seen = new Set<boolean>()
    for (const position of [4, 5, 6, 7, 8, 9]) {
      await page.goto(`${FAMILY.path}/mi-gente/abanico?place=${position}`)
      const panel = page.getByTestId('fan.peek')
      await expect(panel).toBeVisible()
      const href = (await page.getByTestId('fan.peek.page').getAttribute('href'))!
      const has = known.has(href.split('/').at(-1)!)
      seen.add(has)
      if (has) await expectDrawn(panel.locator('img'))
      else await expect(panel.locator('rt-portrait')).toHaveCount(0)
    }
    expect(seen.size).toBe(2)
  })

  test('test_an_image_that_fails_is_asked_for_once_and_leaves_the_row_like_the_others', async ({
    browser,
  }) => {
    // The requests of a service worker pass a route by.
    const context = await browser.newContext({
      storageState: UNLOCKED_STATE,
      serviceWorkers: 'block',
    })
    try {
      const page = await context.newPage()
      const asked: string[] = []
      await page.route(`**${PORTRAITS}/*`, (route) => {
        asked.push(route.request().url())
        return route.fulfill({ status: 404, json: { code: 'E_TREE_NOT_FOUND' } })
      })
      await openThread(page)
      const { withOne } = await rowsWithAndWithout(page)
      await withOne.scrollIntoViewIfNeeded()
      await expect.poll(() => asked.length).toBeGreaterThan(0)
      await expect(withOne.locator('img')).toHaveCount(0)
      await expect(withOne.locator('rt-portrait')).toBeHidden()

      await withOne.getByRole('link').click()
      await expect(page.getByTestId('person.family')).toBeVisible()
      await expect(face(page)).toBeHidden()
      const before = asked.length
      await page.waitForLoadState('networkidle')
      expect(asked.length).toBe(before)
      // Once in the row; on the page of the person, once at its head and once in the figure.
      for (const address of new Set(asked)) {
        expect(asked.filter((one) => one === address).length).toBeLessThanOrEqual(3)
      }
    } finally {
      await context.close()
    }
  })

  test('test_closing_the_tree_leaves_nothing_of_the_portraits_on_the_device', async ({
    browser,
    browserName,
  }) => {
    test.skip(browserName === 'webkit', 'No service worker there (playwright.config.ts)')
    // Its own context: the routes of the fixtures turn the HTTP cache off.
    const context = await browser.newContext({ storageState: UNLOCKED_STATE })
    try {
      const page = await context.newPage()
      await page.goto(FAMILY.path)
      await page.evaluate(() => navigator.serviceWorker.ready)
      await page.reload()
      await expect
        .poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null))
        .toBe(true)
      await openPortrayed(page)
      const image = (await face(page).getByRole('img').getAttribute('src'))!
      const onDevice = () =>
        page.evaluate(async () => {
          const addresses: string[] = []
          for (const name of await caches.keys()) {
            const requests = await (await caches.open(name)).keys()
            addresses.push(...requests.map(({ url }) => url))
          }
          return addresses.filter((url) => new URL(url).pathname.startsWith('/api/'))
        })
      const isCached = () =>
        page.evaluate(
          (url) =>
            fetch(`${url}&ngsw-bypass`, { cache: 'only-if-cached', mode: 'same-origin' }).then(
              ({ ok }) => ok,
              () => false
            ),
          image
        )
      await page.evaluate((url) => fetch(`${url}&ngsw-bypass`), image)
      expect(await isCached()).toBe(true)
      // The images were asked for through the worker, and it kept none.
      expect(await onDevice()).toEqual([])
      const saved = () => page.evaluate(savedRecords)
      expect(JSON.stringify(await saved())).toContain('"portraits":')

      // Offline the same people have a portrait: the index is there, and so are images seen before.
      await context.setOffline(true)
      await page.reload()
      await expectDrawn(face(page).getByRole('img'))
      expect(await face(page).getByRole('img').getAttribute('src')).toBe(image)
      await context.setOffline(false)

      await closeTheTree(page)
      await expect(page.getByTestId('unlock.name')).toHaveText(FAMILY.name)
      await expect.poll(() => kept(page)).toEqual({ records: [], trees: null, viewers: [] })
      expect(await saved()).toEqual([])
      expect(await onDevice()).toEqual([])
      await expect.poll(isCached).toBe(false)
      const texts = await page.evaluate(() => [
        JSON.stringify({ ...localStorage }),
        JSON.stringify({ ...sessionStorage }),
        document.body.innerHTML,
      ])
      for (const text of texts) expect(text).not.toContain('/portraits/')
    } finally {
      await context.close()
    }
  })

  for (const language of LANGUAGES) {
    for (const theme of THEMES) {
      test(`test_the_portraits_fit_and_are_accessible_${language}_${theme}`, async ({ page }) => {
        await page.setViewportSize({ width: 360, height: 740 })
        await prefer(page, language, theme)
        await openPortrayed(page)
        const look = async (name: string) => {
          await expectNoOverflow(page, name)
          await expectLargeTargets(page)
          await expectNoSeriousViolations(page)
        }
        await look('person')
        await face(page).click()
        await expectDrawn(page.getByRole('dialog').getByRole('img'))
        await look('enlarged')
      })
    }
  }
})

/** Every record of the app in IndexedDB, whole. Runs in the page. */
async function savedRecords(): Promise<unknown[]> {
  const settled = <T>(request: IDBRequest<T>) =>
    new Promise<T>((resolve, reject) => {
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
  const records: unknown[] = []
  for (const { name } of await indexedDB.databases()) {
    if (!name?.startsWith('monkiroots')) continue
    const database = await settled(indexedDB.open(name))
    for (const store of database.objectStoreNames) {
      records.push(...(await settled(database.transaction(store).objectStore(store).getAll())))
    }
    database.close()
  }
  return records
}
