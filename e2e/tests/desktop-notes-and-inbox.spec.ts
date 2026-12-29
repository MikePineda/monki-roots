import {
  expectLargeTargets,
  expectNoOverflow,
  expectNoSeriousViolations,
} from '../accessibility.ts'
import { expect, test } from '../fixtures.ts'
import { GUEST, inboxStory, openSomebody, sendNote } from '../inbox_story.ts'
import { prefer, THEMES } from '../preferences.ts'

const DIALOG = 520

// A trace holds what was typed and the secret of a link.
test.use({ trace: 'off' })

test.describe('a note and the inbox on a desktop', () => {
  test('test_a_guest_writes_in_a_dialog_and_the_keeper_reads_beside_the_list', async ({
    browser,
    baseURL,
  }, { project }) => {
    const { family, keeper, guest, close } = await inboxStory(browser, baseURL!, project.name)
    const about = await openSomebody(guest, family)
    await guest.getByTestId('note.offer').click()
    const dialog = (await guest.getByTestId('note').getByRole('dialog').boundingBox())!
    expect(Math.abs(dialog.width - DIALOG)).toBeLessThanOrEqual(1)
    await guest.keyboard.press('Escape')
    await sendNote(guest, 'Nació dos años antes.')
    await expect(guest.getByTestId('note.sent')).toBeVisible()
    await guest.goto(`${family.path}/tu`)
    await sendNote(guest, 'Faltan las fotos.')
    await expect(guest.getByTestId('note.sent')).toBeVisible()
    await guest.keyboard.press('Escape')
    await expect(guest.getByTestId('you.inbox')).toHaveCount(0)
    await guest.goto(`${family.path}/tu/buzon`)
    await expect(guest).toHaveURL(`${baseURL}/`)

    await keeper.goto(family.path)
    await expect(keeper.getByTestId('topLine.settings')).toContainText('2 nuevos')
    await keeper.getByTestId('topLine.settings').click()
    await keeper.getByTestId('you.inbox').click()
    const [rows, shown] = [keeper.getByTestId('inbox.row'), keeper.getByTestId('inbox.card')]
    await expect(rows).toHaveCount(2)
    await expect(keeper.getByTestId('inbox.list.notes')).toHaveText('Avisos · 2 nuevos')
    await expect(shown).toContainText('Faltan las fotos.')

    await rows.nth(1).press('Enter')
    await expect(shown).toBeFocused()
    await expect(shown).toContainText(about)
    await expect(shown).toContainText(GUEST.name)
    const [list, whole] = [(await rows.nth(1).boundingBox())!, (await shown.boundingBox())!]
    expect(whole.x).toBeGreaterThan(list.x + list.width)

    for (const theme of THEMES) {
      await prefer(keeper, 'es', theme)
      await keeper.reload()
      await expect(rows).toHaveCount(2)
      await expectNoOverflow(keeper, theme)
      await expectLargeTargets(keeper)
      await expectNoSeriousViolations(keeper)
    }

    await rows.nth(1).click()
    await expect(shown).toContainText(about)
    await shown.getByTestId('inbox.mark.done').press('Enter')
    await expect(keeper.getByTestId('inbox.said')).toContainText('Marcado como resuelto')
    await expect(rows.nth(1)).toContainText('Resuelto')
    await expect(keeper.getByTestId('topLine.settings')).toContainText('1 nuevo')
    await rows.nth(0).click()
    await expect(shown).toContainText('Faltan las fotos.')
    await shown.getByTestId('inbox.erase').press('Enter')
    await keeper.getByTestId('erase.confirm').press('Enter')
    await expect(rows).toHaveCount(1)
    await expect(keeper.getByTestId('topLine.settings')).not.toContainText('nuevo')

    await keeper.getByTestId('inbox.list.entries').click()
    await expect(rows).toContainText(GUEST.words)
    await expect(shown).toContainText(GUEST.words)
    await expect(shown).toContainText('se agrega donde armas el árbol')
    await close()
  })
})
