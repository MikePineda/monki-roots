import {
  cutWords,
  expectLargeTargets,
  expectNoOverflow,
  expectNoSeriousViolations,
} from '../accessibility.ts'
import { FAMILY, UNLOCKED_STATE } from '../family.ts'
import { expect, test } from '../fixtures.ts'
import { GUEST, inboxStory, openSomebody, sendNote } from '../inbox_story.ts'
import { tabKey } from '../keyboard.ts'
import { LANGUAGES, prefer, THEMES } from '../preferences.ts'

// A trace holds what was typed and the secret of a link.
test.use({ trace: 'off' })

test.describe('J25 a note to whoever keeps the tree, and their inbox', () => {
  test('test_a_guest_writes_and_the_keeper_counts_reads_solves_and_erases', async ({
    browser,
    baseURL,
  }, { project }) => {
    const { family, keeper, guest, close } = await inboxStory(browser, baseURL!, project.name)

    // A note on a person and one on the tree. Nobody is asked for a name again.
    const about = await openSomebody(guest, family)
    await sendNote(guest, 'Nació dos años antes.\nLo dice su acta.')
    await expect(guest.getByTestId('note').getByRole('heading').first()).toHaveText(
      /Gracias, .*Brixa/
    )
    await expect(guest.getByTestId('note.sent')).toBeFocused()
    await expect(guest.getByTestId('note.sent')).toContainText('Lo dice su acta.')
    await guest.getByTestId('note.close').click()
    await expect(guest.getByTestId('note.offer')).toBeFocused()

    await guest.goto(`${family.path}/tu`)
    await sendNote(guest, 'Faltan las fotos de los abuelos.')
    await expect(guest.getByTestId('note.sent')).toBeVisible()
    await guest.keyboard.press('Escape')

    // Without a connection it stays, says so, and arrives when it is sent again.
    await guest.context().setOffline(true)
    await sendNote(guest, 'Este llega más tarde.')
    await expect(guest.getByTestId('note.refused')).toContainText('No hay conexión.')
    await guest.keyboard.press('Escape')
    await expect(guest.getByTestId('note.offer')).toContainText('Tienes un aviso sin terminar.')
    await guest.context().setOffline(false)
    await guest.getByTestId('note.offer').click()
    await expect(guest.getByTestId('note.text').locator('textarea')).toHaveValue(
      'Este llega más tarde.'
    )
    await guest.getByTestId('note.send').click()
    await expect(guest.getByTestId('note.sent')).toBeVisible()
    await guest.keyboard.press('Escape')

    // For a guest there is no inbox: no row, no count, and its address is that of no page.
    const asked: string[] = []
    guest.on('request', (request) => {
      if (/\/(?:feedback|visitors)\b/.test(new URL(request.url()).pathname)) {
        asked.push(request.method())
      }
    })
    await expect(guest.getByTestId('you.inbox')).toHaveCount(0)
    await guest.goto(`${family.path}/tu/nada`)
    await expect(guest).toHaveURL(`${baseURL}/`)
    const unknown = await guest.title()
    for (const address of ['tu/buzon', 'you/inbox']) {
      await guest.goto(`${family.path}/${address}`)
      await expect(guest).toHaveURL(`${baseURL}/`)
      expect(await guest.title()).toBe(unknown)
      await expect(guest.locator('body')).not.toContainText(/buz[oó]n/i)
    }
    expect(asked).toEqual([])

    // The keeper sees how many wait, on every page.
    await keeper.goto(family.path)
    await expect(keeper.getByTestId('topLine.you')).toContainText('3 nuevos')
    await keeper.getByTestId('topLine.you').click()
    await expect(keeper.getByTestId('you.inbox')).toContainText('3 nuevos')
    await keeper.getByTestId('you.inbox').click()
    await expect(keeper).toHaveURL(/\/tu\/buzon\?list=notes$/)
    const cards = keeper.getByTestId('inbox.card')
    await expect(cards).toHaveCount(3)
    await expect(cards.nth(0)).toContainText('Este llega más tarde.')
    await expect(cards.nth(2)).toContainText(about)
    await expect(cards.nth(2)).toContainText('Nació dos años antes.')
    await expect(cards.nth(2)).toContainText('Lo mandó:')
    await expect(cards.nth(2).locator('blockquote')).toHaveText([
      ...[/Nació dos años antes\./, GUEST.name, GUEST.words],
    ])

    // One is solved, one is erased, and the count follows.
    await cards.nth(2).getByTestId('inbox.mark.done').click()
    await expect(keeper.getByTestId('inbox.said')).toContainText('Marcado como resuelto')
    await expect(cards.nth(2)).toContainText('Resuelto')
    await expect(cards.nth(2)).toBeFocused()
    await cards.nth(1).getByTestId('inbox.erase').click()
    await keeper.getByTestId('erase.keep').click()
    await expect(cards.nth(1).getByTestId('inbox.erase')).toBeFocused()
    await cards.nth(1).getByTestId('inbox.erase').click()
    await keeper.getByTestId('erase.confirm').click()
    await expect(keeper.getByTestId('inbox.said')).toHaveText('Listo. Se borró.')
    await expect(cards).toHaveCount(2)
    await expect(keeper.getByRole('tabpanel')).toBeFocused()
    await expect(keeper.getByTestId('topLine.you')).toContainText('1 nuevo')

    // From a note to the person it speaks of, and back to the same list.
    await cards.nth(1).getByRole('link', { name: about }).click()
    await expect(keeper.getByTestId('person.header')).toContainText(about)
    await keeper.goBack()
    await expect(cards).toHaveCount(2)

    // Who came in, in the words they gave.
    await keeper.getByTestId('inbox.list.entries').click()
    await expect(cards).toHaveCount(1)
    await expect(cards).toContainText(GUEST.name)
    await expect(cards).toContainText('Otro parentesco. Lo dijo así:')
    await expect(cards.locator('blockquote')).toHaveText(GUEST.words)
    await expect(cards).toContainText('se agrega donde armas el árbol')
    // The name and the words of living people are in no address and in no title.
    expect(decodeURIComponent(keeper.url()) + (await keeper.title())).not.toContain('Brixa')

    await close()
  })

  test.describe('with notes that are hard to draw', () => {
    // The answers are invented here, and a service worker would ask for them itself.
    test.use({ storageState: UNLOCKED_STATE, serviceWorkers: 'block' })

    const now = '2026-12-28T17:05:00.000Z'
    const visitor = {
      ...{ id: 1, invitationId: 1, name: 'שלום Zörblaxantinopolitanamente', side: 'both' },
      identity: { kind: 'other', personId: null, note: `«שלום» 👵🏽 ${'x'.repeat(150)}` },
      ...{ createdAt: now, updatedAt: now },
    }
    const note = (id: number, state: string, text: string) => ({
      ...{ id, personId: null, page: null, text, state, createdAt: now, visitor },
    })
    const NOTES = [
      note(3, 'new', `<img src=x> https://example.com/${'y'.repeat(300)}`),
      note(2, 'seen', 'שלום, חסרה תמונה 👨‍👩‍👧\nz̈̃a̋ łó'),
      note(1, 'done', 'Faltan fotos.'),
    ]

    test.beforeEach(async ({ page }) => {
      const answer = (rows: object) => ({ json: { ...rows, page: 1, perPage: 50, total: 3 } })
      await page.route(/\/feedback\?page=/, (route) => route.fulfill(answer({ feedback: NOTES })))
      await page.route(/\/visitors\?page=/, (route) =>
        route.fulfill(
          answer({
            visitors: [1, 2, 3].map((id) => ({
              ...visitor,
              id,
              name: id === 3 ? null : visitor.name,
            })),
          })
        )
      )
    })

    for (const theme of THEMES) {
      test(`test_every_screen_fits_and_can_be_used_${theme}`, async ({ page }) => {
        await prefer(page, 'es', theme)
        for (const list of ['notes', 'entries']) {
          await page.goto(`${FAMILY.path}/tu/buzon?list=${list}`)
          await expect(page.getByTestId('inbox.card')).toHaveCount(3)
          await expectNoOverflow(page, list)
          await expectLargeTargets(page)
          await expectNoSeriousViolations(page)
        }
        await expect(page.locator('main img[src="x"]')).toHaveCount(0)
        await page.getByTestId('inbox.erase').first().click()
        await expect(page.getByTestId('erase.confirm')).toBeVisible()
        await expectNoOverflow(page, 'the question')
        await expectNoSeriousViolations(page)

        await page.goto(`${FAMILY.path}/tu`)
        await expect(page.getByTestId('you.inbox')).toContainText('1 nuevo')
        await expectNoOverflow(page, 'the page about you')
        await expectNoSeriousViolations(page)

        await openSomebody(page, FAMILY)
        await page.getByTestId('note.offer').click()
        await page.getByTestId('note.text').locator('textarea').fill('x'.repeat(1100))
        await expect(page.getByTestId('note')).toContainText('quita 100 letras')
        await expect(page.getByTestId('note.send')).toBeDisabled()
        await expectNoOverflow(page, 'the note')
        await expectLargeTargets(page)
        await expectNoSeriousViolations(page)
      })
    }

    for (const language of LANGUAGES) {
      test(`test_with_text_at_200_percent_on_a_phone_of_360px_no_word_is_cut_${language}`, async ({
        page,
      }) => {
        // Only words of the app and of an ordinary note: one of 300 letters fits nowhere.
        await page.route(/\/feedback\?page=/, (route) =>
          route.fulfill({
            json: {
              feedback: [
                {
                  ...NOTES[2],
                  state: 'new',
                  visitor: {
                    ...visitor,
                    name: 'Brixa',
                    identity: { kind: 'other', personId: null, note: 'soy ahijada' },
                  },
                },
              ],
              ...{ page: 1, perPage: 50, total: 1 },
            },
          })
        )
        await prefer(page, language, 'light')
        await page.setViewportSize({ width: 360, height: 780 })
        const large = () => page.evaluate(() => (document.documentElement.style.fontSize = '200%'))

        await page.goto(`${FAMILY.path}/tu/buzon?list=notes`)
        await expect(page.getByTestId('inbox.card')).toHaveCount(1)
        await large()
        await expectNoOverflow(page, 'the notes')
        expect(await cutWords(page.locator('main'))).toEqual([])
        await page.getByTestId('inbox.erase').click()
        expect(await cutWords(page.getByTestId('erase'))).toEqual([])
        await page.keyboard.press('Escape')

        await page.goto(`${FAMILY.path}/tu`)
        await expect(page.getByTestId('you.inbox').locator('rt-state-pill')).toBeVisible()
        await large()
        await expectNoOverflow(page, 'the page about you')
        expect(await cutWords(page.getByTestId('you.inbox'))).toEqual([])
        expect(await cutWords(page.getByTestId('topLine.you'))).toEqual([])

        await openSomebody(page, FAMILY)
        await large()
        expect(await cutWords(page.getByTestId('note.offer'))).toEqual([])
        await page.getByTestId('note.offer').click()
        await expectNoOverflow(page, 'the note')
        expect(await cutWords(page.getByTestId('note'))).toEqual([])

        // It left and no answer came: the row and the sheet go on saying that it may be there.
        await page.route(/\/feedback$/, (route) => route.abort('connectionreset'))
        await page.getByTestId('note.text').locator('textarea').fill('Otro año.')
        await page.getByTestId('note.send').click()
        const warning = await page.getByTestId('note.refused').innerText()
        await page.keyboard.press('Escape')
        await expect(page.getByTestId('note.offer')).toContainText(
          language === 'es' ? 'No sabemos si tu aviso llegó.' : 'We do not know whether'
        )
        expect(await cutWords(page.getByTestId('note.offer'))).toEqual([])
        await expectNoOverflow(page, 'the page of a note that may have arrived')
        await page.getByTestId('note.offer').click()
        await expect(page.getByTestId('note.refused')).toHaveText(warning)
        expect(await cutWords(page.getByTestId('note'))).toEqual([])
      })
    }

    test('test_the_keyboard_goes_from_the_field_to_the_button_and_out', async ({
      page,
      browserName,
    }) => {
      await openSomebody(page, FAMILY)
      await page.getByTestId('note.offer').press('Enter')
      await expect(page.getByTestId('note').getByRole('heading', { level: 2 })).toBeFocused()
      const field = page.getByTestId('note.text').locator('textarea')
      await page.keyboard.press(tabKey(browserName))
      await page.keyboard.press(tabKey(browserName))
      await expect(field).toBeFocused()
      await page.keyboard.type('Otro año.')
      await expect(page.getByTestId('note.send')).toBeEnabled()
      await page.keyboard.press(tabKey(browserName))
      await expect(page.getByTestId('note.send')).toBeFocused()
      await page.keyboard.press('Escape')
      await expect(page.getByTestId('note.offer')).toBeFocused()
      await expect(page.getByTestId('note.offer')).toContainText('Tienes un aviso sin terminar.')
    })

    test('test_the_list_says_when_there_is_no_connection_and_reads_again', async ({ page }) => {
      await page.route(/\/feedback\?page=/, (route) => route.abort('internetdisconnected'))
      await page.goto(`${FAMILY.path}/tu/buzon?list=notes`)
      await expect(page.getByTestId('inbox.unread')).toContainText('No hay conexión')
      await expectNoSeriousViolations(page)
      await page.unroute(/\/feedback\?page=/)
      await page.route(/\/feedback\?page=/, (route) =>
        route.fulfill({ json: { feedback: [], page: 1, perPage: 50, total: 0 } })
      )
      await page.getByTestId('inbox.again').click()
      await expect(page.getByTestId('inbox.empty')).toContainText('No hay avisos')
      await expectNoSeriousViolations(page)
    })
  })
})
