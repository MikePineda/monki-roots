import {
  expectLargeTargets,
  expectNoOverflow,
  expectNoSeriousViolations,
} from '../accessibility.ts'
import { expectNoLink, keeperOf, typeName } from '../first_visit.ts'
import { expect, test } from '../fixtures.ts'
import { prefer, THEMES } from '../preferences.ts'
import { goTheWholeWay } from '../tour.ts'

// A trace holds the address of a page, and the first one has the secret of a link.
test.use({ trace: 'off', storageState: { cookies: [], origins: [] } })

test.describe('coming in by a link on a desktop', () => {
  for (const theme of THEMES) {
    test(`test_the_field_stands_beside_its_answers_and_the_result_beside_the_album_${theme}`, async ({
      page,
      browser,
    }, { project }) => {
      const keeper = await keeperOf(browser, project.name)
      const { address } = await keeper.link()
      await prefer(page, 'es', theme)
      const check = async (id: string) => {
        await expect(page.getByTestId(id).first()).toBeVisible()
        await expectNoOverflow(page, id)
        await expectLargeTargets(page)
        await expectNoSeriousViolations(page)
      }
      const boxOf = async (id: string) => (await page.getByTestId(id).first().boundingBox())!

      await page.goto(address)
      await check('entry.welcome')
      const enter = await boxOf('entry.enter')
      expect(enter.y + enter.height, 'the way in is seen without scrolling').toBeLessThan(900)

      await page.getByTestId('entry.enter').press('Enter')
      await check('entry.side.paternal')
      await page.getByTestId('entry.side.both').press('Enter')
      await expectNoLink(page, address)
      await typeName(page, 'Pim Tarnáblix Quándrel')
      await check('entry.name.parents')
      const [field, parents] = [await boxOf('entry.name.field'), await boxOf('entry.name.parents')]
      expect(parents.x).toBeGreaterThanOrEqual(field.x + field.width)
      expect(await page.evaluate(() => scrollY), 'the first answer is in sight').toBe(0)
      expect(Math.abs(parents.width - field.width)).toBeLessThanOrEqual(1)

      await page.getByTestId('entry.name.parents').first().press('Enter')
      await page.getByTestId('entry.confirm.yes').press('Enter')
      await check('entry.result.album')
      const [title, album] = [await boxOf('entry.title'), await boxOf('entry.result.album')]
      expect(album.x).toBeGreaterThanOrEqual(title.x + title.width)
      await page.getByTestId('entry.result.enter').press('Enter')
      await expect(page.getByTestId('rail')).toBeVisible()
      await keeper.close()
    })
  }

  test('test_a_relative_goes_from_the_address_through_the_tour_to_the_first_page', async ({
    page,
    browser,
  }, { project }) => {
    const pieces = ['album', 'places', 'panel', 'search', 'you']
    await goTheWholeWay(page, browser, project.name, pieces)
  })
})
