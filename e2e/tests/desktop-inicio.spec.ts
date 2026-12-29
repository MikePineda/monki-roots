import type { Page } from '@playwright/test'
import { expectNoOverflow, expectNoSeriousViolations } from '../accessibility.ts'
import { openAsTheRoot } from '../cover.ts'
import { UNLOCKED_STATE } from '../family.ts'
import { expect, test } from '../fixtures.ts'
import { prefer, THEMES } from '../preferences.ts'

const box = async (page: Page, id: string) => (await page.getByTestId(id).boundingBox())!

test.describe('inicio on a desktop', () => {
  test.use({ storageState: UNLOCKED_STATE })

  test('test_the_album_and_the_fact_of_the_day_stand_beside_the_doors_and_the_facts', async ({
    page,
  }) => {
    await openAsTheRoot(page)
    await expect(page.getByTestId('cover.oldest')).toBeVisible()
    const [album, fact, door, record] = [
      await box(page, 'cover.album'),
      await box(page, 'cover.fact'),
      await box(page, 'cover.ancestors'),
      await box(page, 'cover.oldest'),
    ]
    expect([album.width, fact.width, door.width].map(Math.round)).toEqual([
      ...[560, 560],
      // The rest: 520px, less what the scroll bar of the window takes.
      expect.closeTo(512, -1.3),
    ])
    expect(Math.round(door.x - album.x)).toBe(560 + 32)
    expect(fact.y).toBeGreaterThan(album.y + album.height)
    expect(record.x).toBeGreaterThan(album.x + album.width)
    await expect(page.getByText('Tú y los tuyos. Haz clic en alguien')).toBeVisible()

    // Down the left column, then down the right one: the way of the eye.
    const stops = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('main a, main button')]
        .map((stop) => stop.closest('[data-testid^="cover."]')?.getAttribute('data-testid') ?? '')
        .filter((id, at, all) => id !== 'cover.tree' && id !== all[at - 1])
    )
    expect(stops).toEqual([
      ...['cover.album', 'cover.anotherFact', 'cover.allFacts'],
      ...['cover.ancestors', 'cover.countries', 'cover.generations', 'cover.surnames'],
      ...['cover.oldest', 'cover.longestLife', 'cover.repeatedName'],
    ])
  })

  for (const theme of THEMES) {
    test(`test_inicio_fits_and_is_accessible_at_every_width_of_a_desktop_${theme}`, async ({
      page,
    }) => {
      await prefer(page, 'es', theme)
      await openAsTheRoot(page)
      for (const width of [1440, 1280, 1024]) {
        await page.setViewportSize({ width, height: 900 })
        await expectNoOverflow(page, `inicio at ${width}`)
        await expectNoSeriousViolations(page)
      }
      await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))
      for (const width of [1024, 1440]) {
        await page.setViewportSize({ width, height: 900 })
        await expectNoOverflow(page, `inicio at ${width}, at 200 %`)
      }
    })
  }
})
