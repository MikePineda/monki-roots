import type { Page } from '@playwright/test'
import {
  expectLargeTargets,
  expectNoOverflow,
  expectNoSeriousViolations,
} from '../accessibility.ts'
import { faces, openAsTheRoot, told } from '../cover.ts'
import { FAMILY, UNLOCKED_STATE } from '../family.ts'
import { expect, test } from '../fixtures.ts'
import { LANGUAGES, prefer, THEMES } from '../preferences.ts'

const top = async (page: Page, id: string) => (await page.getByTestId(id).boundingBox())!.y

/** The first page on a phone, for somebody of the tree. */
test.describe('J22 inicio', () => {
  test.use({ storageState: UNLOCKED_STATE })

  test('test_a_relative_meets_their_family_first_and_each_face_opens_that_person', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await openAsTheRoot(page)
    await expect(page).toHaveTitle(`Inicio · ${FAMILY.name}`)
    await expect(page.getByTestId('pageHead.lead')).toHaveText(
      'Este es el árbol de tu familia: 384 antepasados conocidos.'
    )

    // Seven faces, and their names say what each of them is.
    const names = await faces(page).allInnerTexts()
    const relations = ['tu abuelo paterno', 'tu abuela paterna', 'tu abuelo materno']
    for (const [at, relation] of [
      ...relations,
      'tu abuela materna',
      'tu papá',
      'tu mamá',
    ].entries())
      await expect(faces(page).nth(at)).toHaveAccessibleName(new RegExp(`, ${relation}$`))
    await expect(faces(page).last()).toHaveAccessibleName(/^Tú, /)
    expect(names).toHaveLength(7)

    // The whole album is on the first screen, over the navigation.
    const album = (await page.getByTestId('cover.album').boundingBox())!
    const nav = (await page.getByTestId('nav').boundingBox())!
    expect(album.y + album.height).toBeLessThanOrEqual(nav.y)

    await faces(page).nth(4).click()
    await expect(page.getByTestId('person.header')).toContainText('Es tu padre.')
  })

  test('test_on_a_phone_the_fact_of_the_day_ends_the_page_for_the_eye_and_for_the_keyboard', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await openAsTheRoot(page)
    await expect(page.getByTestId('cover.oldest')).toBeVisible()
    const order = ['cover.album', 'cover.ancestors', 'cover.surnames', 'cover.oldest', 'cover.fact']
    const tops = await Promise.all(order.map((id) => top(page, id)))
    expect(tops).toEqual([...tops].sort((a, b) => a - b))
    const inThePage = await page.evaluate(
      (ids) =>
        [...document.querySelectorAll('[data-testid]')]
          .map((one) => one.getAttribute('data-testid')!)
          .filter((id) => ids.includes(id)),
      order
    )
    expect(inThePage).toEqual(order)

    await expect(told(page, 'cover.generations')).toHaveText('76 generaciones')
    await page.getByTestId('cover.oldest').click()
    await expect(page.getByTestId('person.header')).toBeVisible()
  })

  test('test_no_word_of_the_title_or_of_a_door_is_cut_in_two_on_a_narrow_phone', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 740 })
    await page.goto(FAMILY.path)
    await expect(page.getByTestId('cover.oldest')).toBeVisible()
    /** Words of an element that take more than one line. */
    const cut = (selector: string) =>
      page.locator(selector).evaluateAll((all) =>
        all.flatMap((one) => {
          const text = document.createTreeWalker(one, NodeFilter.SHOW_TEXT).nextNode() as Text
          return [...text.data.matchAll(/\S+/g)].flatMap((word) => {
            const range = document.createRange()
            range.setStart(text, word.index)
            range.setEnd(text, word.index + word[0].length)
            return new Set([...range.getClientRects()].map(({ top }) => top)).size > 1 ? word : []
          })
        })
      )
    expect(await cut('h1')).toEqual([])
    expect(await cut('[data-part="name"], [data-part="question"], [data-part="value"]')).toEqual([])
  })

  for (const language of LANGUAGES) {
    for (const theme of THEMES) {
      test(`test_inicio_of_somebody_of_the_tree_fits_and_is_accessible_${language}_${theme}`, async ({
        page,
      }) => {
        await page.setViewportSize({ width: 360, height: 740 })
        await prefer(page, language, theme)
        await openAsTheRoot(page)
        await expectNoOverflow(page, 'inicio')
        await expectLargeTargets(page)
        await expectNoSeriousViolations(page)

        await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))
        await expectNoOverflow(page, 'inicio at 200 %')
      })
    }
  }
})
