import {
  expectLargeTargets,
  expectNoOverflow,
  expectNoSeriousViolations,
} from '../accessibility.ts'
import { UNLOCKED_STATE } from '../family.ts'
import { expect, test } from '../fixtures.ts'
import { LANGUAGES, prefer, THEMES } from '../preferences.ts'
import { splitWords, TIME_AND_SURNAMES } from '../time_and_surnames.ts'

test.describe('the pages of the time and of the surnames on a desktop', () => {
  test.use({ storageState: UNLOCKED_STATE })

  for (const language of LANGUAGES) {
    for (const theme of THEMES) {
      for (const { path, ready } of TIME_AND_SURNAMES) {
        test(`test_the_page_takes_the_width_and_is_accessible_${language}_${theme}: ${path}`, async ({
          page,
        }) => {
          await page.setViewportSize({ width: 1440, height: 900 })
          await prefer(page, language, theme)
          await page.goto(path)
          await expect(page.getByTestId(ready).first()).toBeVisible()

          const [main, side] = [
            (await page.locator('[data-part="main"]').first().boundingBox())!,
            (await page.locator('[data-part="side"]').first().boundingBox())!,
          ]
          expect(side.x).toBeGreaterThan(main.x + main.width)
          expect(main.width).toBeGreaterThan(side.width)
          expect(await splitWords(page)).toEqual([])
          await expectNoOverflow(page, path)
          await expectLargeTargets(page)
          await expectNoSeriousViolations(page)
        })
      }
    }
  }
})
