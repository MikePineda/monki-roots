import {
  expectLargeTargets,
  expectNoOverflow,
  expectNoSeriousViolations,
} from '../accessibility.ts'
import { FAMILY, UNLOCKED_STATE } from '../family.ts'
import { expect, test } from '../fixtures.ts'
import { comeInBy, fakeDevice, lastInvitation } from '../inviting.ts'
import { openYou } from '../navigation.ts'
import { prefer, THEMES } from '../preferences.ts'

const DIALOG = 520

// A trace holds the requests of a page, and one of them has the secret of a link.
test.use({ trace: 'off' })

test.describe('inviting the family on a desktop', () => {
  test.use({ storageState: UNLOCKED_STATE })

  for (const theme of THEMES) {
    test(`test_the_link_is_made_in_a_dialog_and_withdrawn_from_a_table_with_the_keyboard_${theme}`, async ({
      page,
      browser,
      baseURL,
    }) => {
      await prefer(page, 'es', theme)
      await fakeDevice(page, 'copy')
      await page.goto(FAMILY.path)
      await openYou(page)
      await page.getByTestId('you.invite').focus()
      await page.keyboard.press('Enter')
      await expect(page.getByTestId('invite.copy')).toBeVisible()
      const dialog = (await page.getByTestId('invite').getByRole('dialog').boundingBox())!
      expect(Math.abs(dialog.width - DIALOG)).toBeLessThanOrEqual(1)
      // In the middle of the window, and not a sheet at its foot.
      expect(dialog.y).toBeGreaterThan(48)
      expect(dialog.y + dialog.height).toBeLessThan(900 - 48)
      await expectNoOverflow(page, 'the dialog')
      await expectLargeTargets(page)
      await expectNoSeriousViolations(page)

      await page.getByTestId('invite.copy').press('Enter')
      await expect(page.getByTestId('invite.handed')).not.toBeEmpty()
      const { secret } = await lastInvitation(page)
      await page.keyboard.press('Escape')
      await expect(page.getByTestId('you.invite')).toBeFocused()
      const relative = await comeInBy(browser, baseURL!, secret)

      await page.getByTestId('you.invitations').click()
      const table = page.getByTestId('invitations.rows').getByRole('table')
      await expect(table.getByRole('columnheader')).toHaveText([
        ...['Enlace', 'Han entrado', 'Hasta cuándo', 'Qué hacer'],
      ])
      await expect(table.getByTestId('invitations.link')).toContainText('Ha entrado 1 de 50')
      await expectNoOverflow(page, 'the table')
      await expectLargeTargets(page)
      await expectNoSeriousViolations(page)

      await page.getByTestId('invitations.withdraw').press('Enter')
      await expect(page.getByTestId('withdraw.confirm')).toBeVisible()
      await expectNoSeriousViolations(page)
      await page.keyboard.press('Escape')
      await expect(page.getByTestId('invitations.withdraw')).toBeFocused()
      await page.keyboard.press('Enter')
      await page.getByTestId('withdraw.confirm').press('Enter')
      await expect(page.getByTestId('invitations.said')).not.toBeEmpty()
      // The button is gone with its link: the list has the focus, and not the top of the page.
      await expect(page.getByRole('region', { name: 'Tus enlaces' })).toBeFocused()

      const theirs = await relative.newPage()
      await theirs.goto(FAMILY.path)
      await expect(theirs.getByTestId('unlock.name')).toBeVisible()
      await relative.close()
    })
  }
})
