import type { Page } from '@playwright/test'
import {
  expectLargeTargets,
  expectNoOverflow,
  expectNoSeriousViolations,
} from '../accessibility.ts'
import { FAMILY, UNLOCKED_STATE } from '../family.ts'
import { expect, test } from '../fixtures.ts'
import { goTo, openMoreOptions } from '../navigation.ts'
import { LANGUAGES, prefer, THEMES } from '../preferences.ts'
import { enterWholeScreen, expectWholeScreen } from '../whole_screen.ts'

const MAP = `${FAMILY.path}/lugares/mapa`

/** The frame of the map, which cuts off what is outside it. */
const STAGE = '[data-map-stage]'

const count = (page: Page) => page.getByTestId('map.count')
const slider = (page: Page) => page.getByRole('slider')
/** A country with ancestors, as a shape on the map. */
const shape = (page: Page, code: string) => page.locator(`[data-code="${code}"]`)
/** The dot of a country too small for a finger. */
const mark = (page: Page, code: string) => page.locator(`[data-mark="${code}"]`)
const row = (page: Page, code: string) => page.locator(`button[data-country="${code}"]`)
const scale = async (page: Page) =>
  Number(await page.locator('[data-scale]').getAttribute('data-scale'))

async function openMap(page: Page, query = '') {
  await page.goto(`${MAP}${query}`)
  await expect(count(page)).toBeVisible()
  await expect(shape(page, 'MX')).toBeAttached()
}

const VIEWS: { name: string; open: (page: Page) => Promise<void> }[] = [
  { name: 'map', open: (page) => openMap(page) },
  {
    name: 'a selected country',
    open: async (page) => {
      await openMap(page, '?country=ES')
      await expect(page.getByTestId('map.person').first()).toBeVisible()
      await expect(page.getByTestId('map.panel')).toBeVisible()
    },
  },
  {
    name: 'moves of one century',
    open: async (page) => {
      await openMap(page, '?layer=moves&century=17')
      await expect(page.getByTestId('map.largestMove')).toBeVisible()
    },
  },
  {
    name: 'tables',
    open: async (page) => {
      await page.goto(`${MAP}?look=table`)
      await expect(page.getByTestId('map.table')).toBeVisible()
    },
  },
]

test.describe('J08 the origins map', () => {
  test.use({ storageState: UNLOCKED_STATE })

  test('test_a_relative_sees_where_the_family_was_born', async ({ page }) => {
    const geometry: string[] = []
    page.on('request', (request) => {
      if (request.url().includes('/geo/')) geometry.push(new URL(request.url()).pathname)
    })
    await page.goto(FAMILY.path)
    await expect(page.getByTestId('cover.countries')).toBeVisible()
    expect(geometry).toEqual([])
    await goTo(page, 'places', 'map')
    await expect(page).toHaveURL(new RegExp(`${MAP}$`))
    await expect(page).toHaveTitle(`Mapa de orígenes · ${FAMILY.name}`)

    await expect(shape(page, 'MX')).toBeVisible()
    await expect(shape(page, 'FR')).toHaveAttribute('data-tone', 'guess')
    for (const code of ['VA', 'MT']) await expect(mark(page, code)).toBeAttached()
    expect(new Set(geometry)).toEqual(new Set(['/geo/world.json']))

    const everybody = await count(page).textContent()
    await slider(page).fill(await slider(page).getAttribute('max').then(String))
    await expect(slider(page)).toHaveAttribute('aria-valuetext', /^Siglo\sXX$/)
    await expect(count(page)).not.toHaveText(everybody!)
    await expect(page).toHaveURL(/century=20$/)
    await slider(page).fill('0')
    await expect(count(page)).toHaveText(everybody!)

    await row(page, 'VA').click()
    await expect(page.getByTestId('map.birthCount')).toBeFocused()
    await expect(page.getByTestId('map.panel')).toContainText('Vaticano')
    await expect(page).toHaveURL(new RegExp(`${MAP}\\?country=VA$`))
    const someone = page.getByTestId('map.person').first()
    await someone.click()
    await expect(page.getByTestId('person.header')).toBeVisible()
    await page.getByTestId('back').click()
    await expect(someone).toBeVisible()

    await openMoreOptions(page)
    await page.getByTestId('map.look.table').click()
    // One line for each country, in words, without a row of headers.
    await expect(page.getByTestId('map.table').getByRole('listitem')).toHaveCount(6)
    await expect(page.getByTestId('map.movesTable')).toBeVisible()

    // Everything chosen was one step of the history.
    await page.goBack()
    await expect(page).toHaveURL(new RegExp(`${FAMILY.path}$`))
    await page.getByTestId('cover.countries').click()
    await expect(page).toHaveURL(new RegExp(`${MAP}$`))
  })

  test('test_a_birth_in_a_land_before_its_time_is_doubtful_and_not_on_the_map', async ({
    page,
  }) => {
    await page.goto(`${MAP}?look=table`)
    await expect(page.getByTestId('map.table')).toContainText('México')
    await expect(page.getByTestId('map.table')).not.toContainText('Brasil')
    await openMap(page, '?country=BR')
    await expect(page.getByTestId('map.panel')).toBeHidden()
    await expect(row(page, 'BR')).toHaveCount(0)

    await page.goto(`${FAMILY.path}/buscar`)
    await page.getByTestId('search.field').locator('input').fill('vexador zandrobar')
    await page.getByTestId('people.person').first().click()
    const header = page.getByTestId('person.header')
    await expect(header).toContainText('Nació en Kingdom of Zandrobar · lugar dudoso')
    await expect(page.getByTestId('person.doubtfulPlace')).toBeVisible()
    // Nobody wrote the year of the death: the birth is what tells.
    await expect(header).toContainText('Murió en Kingdom of Zandrobar · lugar dudoso')
    await expect(page.getByTestId('person.doubtfulUndatedPlace')).toBeVisible()
    await expect(header).not.toContainText(/Bra[sz]il/)
    await expect(page.getByTestId('person.map')).toHaveCount(0)
  })

  test('test_a_corrected_birth_is_in_its_country_and_says_who_put_it_there', async ({ page }) => {
    const written = 'Vexmouth 11, España · ubicado en Malta por quien cuida este árbol'
    await openMap(page, '?country=MT&century=20')
    const someone = page.getByTestId('map.person').filter({ hasText: written })
    await expect(someone).toHaveCount(1)
    await someone.click()

    await expect(page.getByTestId('person.header')).toContainText(`Nació en ${written}`)
    await expect(page.getByTestId('person.correctedPlace')).toBeVisible()
    await expect(page.getByTestId('person.map')).toContainText('Malta')
  })

  test('test_a_finger_on_the_map_chooses_a_country', async ({ page }) => {
    await openMap(page)
    const stage = page.locator(STAGE)
    await stage.scrollIntoViewIfNeeded()
    const point = async (code: string) => {
      const box = (await mark(page, code).or(shape(page, code)).first().boundingBox())!
      return [box.x + box.width / 2, box.y + box.height / 2] as const
    }
    await page.touchscreen.tap(...(await point('VA')))
    await expect(page.getByTestId('map.panel')).toContainText('Vaticano')

    // The sea is no country.
    const sea = (await stage.boundingBox())!
    await page.touchscreen.tap(sea.x + sea.width * 0.45, sea.y + sea.height * 0.12)
    await expect(page.getByTestId('map.panel')).toBeHidden()
  })

  test('test_the_whole_world_and_back', async ({ page }) => {
    await openMap(page)
    const first = await scale(page)
    await page.getByTestId('map.zoomIn').click()
    await expect.poll(() => scale(page)).toBeGreaterThan(first)
    await page.getByTestId('map.whole').click()
    await expect.poll(() => scale(page)).toBeLessThan(first)
    await page.getByTestId('map.fit').click()
    await expect.poll(() => scale(page)).toBe(first)
  })

  test('test_the_slider_stays_under_the_finger_and_the_map_where_it_was', async ({ page }) => {
    await openMap(page)
    for (let time = 0; time < 3; time++) {
      const before = await scale(page)
      await page.getByTestId('map.zoomIn').click()
      await expect.poll(() => scale(page)).toBeGreaterThan(before)
    }
    const caption = page.getByTestId('map.outside').locator('p')
    // From the map to the slider: the sentence between them must not change it.
    const layout = async () => {
      const [stage, control] = [
        await page.locator(STAGE).boundingBox(),
        await slider(page).boundingBox(),
      ]
      const view = await page.locator('[data-scale]').getAttribute('transform')
      return { distance: Math.round(control!.y - stage!.y), view }
    }
    const first = await layout()
    const sentences = new Set<string>()
    for (let at = Number(await slider(page).getAttribute('max')); at >= 0; at--) {
      const before = (await slider(page).getAttribute('aria-valuetext'))!
      await slider(page).fill(String(at))
      // The value is there at once; its words are drawn together with the map.
      await expect(slider(page)).not.toHaveAttribute('aria-valuetext', before)
      await expect(slider(page)).toHaveValue(String(at))
      expect(await layout()).toEqual(first)
      sentences.add(await caption.innerText())
    }
    expect(sentences.size).toBeGreaterThan(1)

    await page.getByTestId('map.seeWorld').click()
    await expect(caption).toHaveText('Todos los países con nacimientos están a la vista.')
  })

  test('test_the_map_stands_still_with_reduced_motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openMap(page)
    await expect(page.getByTestId('map.play')).toHaveCount(0)
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await expect(page.getByTestId('map.play')).toBeVisible()
  })

  // One test for each view: axe reads all of the page.
  for (const theme of THEMES) {
    test(`test_the_map_over_the_whole_screen_has_nothing_of_the_page_${theme}`, async ({
      page,
      browserName,
    }) => {
      await page.setViewportSize({ width: 360, height: 740 })
      await prefer(page, 'es', theme)
      await openMap(page, '?country=ES&century=17')
      await expect(page.getByTestId('map.panel')).toBeVisible()
      await enterWholeScreen(page)
      await expectWholeScreen(page, {
        drawing: '[data-testid="map.world"]',
        movableIn: STAGE,
        browserName,
      })
      await expect(page.getByTestId('map.panel')).toBeVisible()
      await page.getByTestId('stage.leave').click()
      await expect(page.getByTestId('stage.enter')).toBeFocused()
      await expect(page.getByRole('navigation').last()).toBeVisible()
    })
  }

  for (const language of LANGUAGES) {
    for (const theme of THEMES) {
      for (const { name, open } of VIEWS) {
        const spec = `test_the_map_fits_and_is_accessible_${language}_${theme}: ${name}`
        test(spec, async ({ page }) => {
          await page.setViewportSize({ width: 360, height: 740 })
          await prefer(page, language, theme)
          await open(page)
          await expect(page.locator('html')).toHaveAttribute('lang', language)
          await expectNoOverflow(page, name, { movableIn: STAGE })
          await expectLargeTargets(page)
          await expectNoSeriousViolations(page)
        })
      }
    }
  }

  test('test_the_map_at_200_percent_still_fits', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    for (const { name, open } of VIEWS) {
      await open(page)
      await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))
      await expectNoOverflow(page, name, { movableIn: STAGE })
    }
  })
})
