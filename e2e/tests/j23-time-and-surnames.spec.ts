import { expectNoOverflow } from '../accessibility.ts'
import { UNLOCKED_STATE } from '../family.ts'
import { expect, test } from '../fixtures.ts'
import { openMoreOptions } from '../navigation.ts'
import { LANGUAGES, prefer } from '../preferences.ts'
import { splitWords, TIME_AND_SURNAMES } from '../time_and_surnames.ts'

test.describe('J23 the pages of the time and of the surnames', () => {
  test.use({ storageState: UNLOCKED_STATE })

  for (const language of LANGUAGES) {
    test(`test_every_word_is_whole_at_200_percent_on_a_phone_of_360_px: ${language}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 360, height: 740 })
      await prefer(page, language, 'light')
      for (const { path, ready } of TIME_AND_SURNAMES) {
        await test.step(path, async () => {
          await page.goto(path)
          await expect(page.getByTestId(ready).first()).toBeVisible()
          await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))
          await expectNoOverflow(page, path)
          expect(await splitWords(page), path).toEqual([])
          await openMoreOptions(page)
          await expectNoOverflow(page, `${path} with its options`)
        })
      }
    })
  }
})
