import type { Page } from '@playwright/test'
import {
  expectLargeTargets,
  expectNoOverflow,
  expectNoSeriousViolations,
} from '../accessibility.ts'
import { FAMILY, FIRST_VISIT_STATE, UNLOCKED_STATE, VIEWER_KEY } from '../family.ts'
import { expect, test } from '../fixtures.ts'
import { tabKey } from '../keyboard.ts'
import { expectWhoLooks, openYou, wayBackToYourself, whoLooks } from '../navigation.ts'
import { LANGUAGES, prefer, THEMES } from '../preferences.ts'
import { anAncestorWhoDied, inviteAParent } from '../who.ts'

const ancestors = (page: Page) => page.getByTestId('cover.ancestors').locator('dd')
const remembered = (page: Page) => page.evaluate((key) => localStorage.getItem(key), VIEWER_KEY)
const field = (page: Page) => page.getByTestId('search.field').locator('input')
/** What the entry of the history keeps of what was typed. */
const typed = (page: Page) => page.evaluate(() => JSON.stringify(history.state))
/** "tú", "tu padre", "your father": what a row would say if it spoke as somebody. */
const SPOKEN_AS_SOMEBODY = /(^|[\s·])(tú|tus?|you|your)($|[\s·])/i

async function expectNoQuestion(page: Page) {
  await expect(page.getByTestId('cover.fact')).toBeVisible()
  await expect(page.getByTestId('who.title')).toHaveCount(0)
  await expect(page.getByTestId('invited.title')).toHaveCount(0)
}

test.describe('J20 who am I, before any page', () => {
  test('test_an_invited_relative_unlocks_says_it_is_them_and_sees_the_tree_from_their_place', async ({
    page,
    browser,
    baseURL,
    browserName,
  }) => {
    const { link, name } = await inviteAParent(browser)
    // The cover of the tree and an id: no name, and nothing of the passphrase.
    const address = new URL(link)
    expect(address.origin).toBe(baseURL)
    expect(address.pathname).toBe(FAMILY.path)
    expect([...address.searchParams.keys()]).toEqual(['you'])
    expect(decodeURIComponent(link)).not.toContain(FAMILY.passphrase)
    for (const word of name.split(/\s+/)) expect(decodeURIComponent(link)).not.toContain(word)

    await page.goto(link)
    await expect(page.getByTestId('unlock.name')).toHaveText(FAMILY.name)
    await expect(page.getByText(name)).toHaveCount(0)
    const passphrase = page.getByTestId('unlock.passphrase').locator('input')
    await passphrase.fill(FAMILY.passphrase)
    await passphrase.press('Enter')

    // The link is still there after the passphrase, and nothing changed yet.
    const question = page.getByTestId('invited.title')
    await expect(question).toHaveText(`¿Eres ${name}?`)
    await expect(question).toBeFocused()
    await expect(page.getByTestId('nav')).toHaveCount(0)
    expect(page.url()).toBe(link)
    expect(await remembered(page)).toBeNull()
    await expectNoSeriousViolations(page)

    // With the keyboard alone: the first stop is "Soy yo".
    await page.keyboard.press(tabKey(browserName))
    await expect(page.getByTestId('invited.yes')).toBeFocused()
    await expect(page.getByTestId('invited.yes')).toHaveText('Soy yo')
    await page.keyboard.press('Enter')

    await expectWhoLooks(page, 'Tú eres', name)
    await expect(ancestors(page)).not.toHaveText('384')
    await expect(page).toHaveURL(FAMILY.path)
    const ownAncestors = await ancestors(page).innerText()

    await page.reload()
    await expectNoQuestion(page)
    await expectWhoLooks(page, 'Tú eres', name)
    await expect(ancestors(page)).toHaveText(ownAncestors)

    // The same link on the device that answered it goes straight on.
    await page.goto(link)
    await expectNoQuestion(page)
    await expect(page).toHaveURL(FAMILY.path)
    await expectWhoLooks(page, 'Tú eres', name)
  })

  test.describe('on a device that entered and was never asked', () => {
    test.use({ storageState: FIRST_VISIT_STATE })

    test('test_a_first_visit_says_not_now_sees_the_tree_as_its_root_and_is_not_asked_again', async ({
      page,
      browserName,
    }) => {
      await page.goto(FAMILY.path)
      const question = page.getByTestId('who.title')
      await expect(question).toHaveText('¿Quién eres?')
      await expect(question).toBeFocused()
      await expect(page.getByTestId('who.person').first()).toBeVisible()
      await expect(page.getByTestId('who.outside')).toHaveText('No estoy en el árbol')
      await expect(page.getByTestId('nav')).toHaveCount(0)
      await expect(page.getByTestId('cover.fact')).toHaveCount(0)
      await expect(page).toHaveTitle(FAMILY.name)

      // Nobody answered yet: a row is a person, not what they are to the root, and the
      // question says whose family it is and whose tree "Ahora no" leaves on screen.
      const rows = page.getByTestId('who.person')
      await expect(rows).toHaveCount(12)
      await expect(rows.filter({ hasText: SPOKEN_AS_SOMEBODY })).toHaveCount(0)
      const meaning = page.getByTestId('who.notNowMeans')
      await expect(meaning).toHaveText(/^\s*Si eliges «Ahora no», verás el árbol como \S.*\.\s*$/)
      const [, root] = /como (.+)\.$/.exec((await meaning.innerText()).trim())!
      await expect(page.getByTestId('who.nearest')).toHaveText(`La familia más cercana de ${root}`)
      await expect(rows.first()).toContainText(root)

      // The keyboard reaches the field first, and "Ahora no" after the family.
      await page.keyboard.press(tabKey(browserName))
      await expect(field(page)).toBeFocused()
      await page.getByTestId('who.notNow').focus()
      await page.keyboard.press('Enter')

      await expect(ancestors(page)).toHaveText('384')
      // Nobody is said to look: the top line says that whoever is there only looks.
      await expect(whoLooks(page)).toContainText('Solo miras')
      await expect(wayBackToYourself(page)).toHaveCount(0)
      await expect(page).toHaveURL(FAMILY.path)
      expect(await remembered(page)).toBe('')

      await page.reload()
      await expectNoQuestion(page)
      await expect(ancestors(page)).toHaveText('384')

      // The way back to the question is on the page about whoever looks, and the tree is
      // whose it said.
      await openYou(page)
      await expect(page.getByTestId('you.who')).toContainText(root)
      await page.getByTestId('who.change').click()
      await page.getByTestId('you.sheet.again').click()
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('¿Quién soy?')
      await expect(page.getByTestId('who.notNow')).toHaveCount(0)
    })

    test('test_the_question_comes_before_the_page_that_a_link_asks_for', async ({ page }) => {
      await page.goto(`${FAMILY.path}/thread?grandparent=4`)
      await expect(page.getByTestId('who.person').first()).toBeVisible()
      await expect(page.getByTestId('thread.line')).toHaveCount(0)

      // Found by their name, which the entry of the history keeps while the question is there.
      const name = await page.getByTestId('who.person').nth(1).locator('.type-name-row').innerText()
      await field(page).fill(name)
      await expect(page.getByTestId('search.count')).not.toBeEmpty()
      await expect.poll(() => typed(page)).toContain(name)
      await page.getByTestId('who.person').filter({ hasText: name }).first().click()
      await expect(page.getByTestId('thread.line')).toBeVisible()
      await expect(page).toHaveURL(`${FAMILY.path}/tiempo/la-linea?grandparent=4`)
      // The page that came has the same entry, and nothing of the name is left in it.
      await expect.poll(() => typed(page)).not.toContain(name)
      expect(await typed(page)).not.toContain('searchText')
      await expectWhoLooks(page, 'Tú eres', name)
    })

    test('test_not_now_leaves_no_typed_name_behind', async ({ page }) => {
      await page.goto(`${FAMILY.path}/tiempo/la-linea`)
      await expect(page.getByTestId('who.person').first()).toBeVisible()
      await field(page).fill('zandrobar')
      await expect(page.getByTestId('search.count')).not.toBeEmpty()
      await expect(
        page.getByTestId('who.person').filter({ hasText: SPOKEN_AS_SOMEBODY })
      ).toHaveCount(0)
      await expect.poll(() => typed(page)).toContain('zandrobar')

      await page.getByTestId('who.notNow').click()
      await expect(page.getByTestId('thread.line')).toBeVisible()
      await expect.poll(() => typed(page)).not.toContain('zandrobar')
      expect(await typed(page)).not.toContain('searchText')
    })

    test('test_a_first_visit_at_the_page_of_the_question_lands_on_the_cover', async ({ page }) => {
      await page.goto(`${FAMILY.path}/who-am-i`)
      await expect(page.getByTestId('who.title')).toHaveText('¿Quién eres?')
      await page.getByTestId('who.person').nth(1).click()

      await expect(ancestors(page)).not.toHaveText('384')
      await expect(whoLooks(page)).toContainText('Tú')
      await expect(whoLooks(page)).not.toContainText('Solo miras')
      await expect(page).toHaveURL(FAMILY.path)
      await expect(page.getByTestId('who.title')).toHaveCount(0)
    })

    test('test_the_question_changes_language_and_theme_with_the_keyboard', async ({
      page,
      browserName,
    }) => {
      await page.setViewportSize({ width: 360, height: 740 })
      await page.goto(FAMILY.path)
      await expect(page.getByTestId('who.person').first()).toBeVisible()
      const tab = tabKey(browserName)

      // After "Ahora no" come the theme and the language, one stop each.
      await page.getByTestId('who.notNow').focus()
      for (const stop of ['who.theme.light', 'who.theme.dark', 'who.theme.system']) {
        await page.keyboard.press(tab)
        await expect(page.getByTestId(stop)).toBeFocused()
      }
      await page.getByTestId('who.theme.dark').focus()
      await page.keyboard.press('Enter')
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
      await page.keyboard.press(tab)
      await page.keyboard.press(tab)
      await expect(page.getByTestId('who.language.es')).toBeFocused()
      await page.keyboard.press(tab)
      await page.keyboard.press('Enter')

      await expect(page.locator('html')).toHaveAttribute('lang', 'en')
      await expect(page.getByTestId('who.title')).toHaveText('Who are you?')
      await expect(page.getByTestId('who.notNowMeans')).toHaveText(
        /^\s*If you choose “Not now”, you will see the tree as \S.*\.\s*$/
      )
      await expect(
        page.getByTestId('who.person').filter({ hasText: SPOKEN_AS_SOMEBODY })
      ).toHaveCount(0)
      await expect(page.getByTestId('who.language.en')).toBeFocused()
      await expectNoOverflow(page, 'who, dark and in English')
      await expectLargeTargets(page)
      await expectNoSeriousViolations(page)
      // Nobody was chosen by the way, and the choice is kept for the pages.
      expect(await remembered(page)).toBeNull()
      await page.getByTestId('who.notNow').click()
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your tree in numbers')
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    })

    test('test_an_invitation_for_somebody_who_died_or_written_twice_asks_the_plain_question', async ({
      page,
      browser,
    }) => {
      const died = await anAncestorWhoDied(browser)
      await page.goto(`${FAMILY.path}?you=${encodeURIComponent(died)}`)
      await expect(page.getByTestId('who.title')).toHaveText('¿Quién eres?')
      await expect(page.getByTestId('invited.title')).toHaveCount(0)
      await expect(page).toHaveURL(FAMILY.path)

      const { link } = await inviteAParent(browser)
      const living = new URL(link).searchParams.get('you')!
      await page.goto(`${link}&you=${encodeURIComponent(living)}`)
      await expect(page.getByTestId('who.title')).toHaveText('¿Quién eres?')
      await expect(page.getByTestId('invited.title')).toHaveCount(0)
      await expect(page).toHaveURL(FAMILY.path)
      expect(await remembered(page)).toBeNull()
    })

    test('test_somebody_else_than_the_invited_gets_the_plain_question_and_a_wrong_link_too', async ({
      page,
      browser,
    }) => {
      const { link, name } = await inviteAParent(browser)
      await page.goto(link)
      await expect(page.getByTestId('invited.title')).toHaveText(`¿Eres ${name}?`)
      await page.getByTestId('invited.no').click()

      await expect(page.getByTestId('who.title')).toBeFocused()
      await expect(page).toHaveURL(FAMILY.path)
      expect(await remembered(page)).toBeNull()

      await page.goto(`${FAMILY.path}?you=nobody-of-this-tree`)
      await expect(page.getByTestId('who.title')).toHaveText('¿Quién eres?')
      await expect(page.getByTestId('invited.title')).toHaveCount(0)
      await expect(page).toHaveURL(FAMILY.path)
      await expect(page.getByText('nobody-of-this-tree')).toHaveCount(0)
    })

    for (const language of LANGUAGES) {
      for (const theme of THEMES) {
        test(`test_the_questions_fit_and_are_accessible_${language}_${theme}`, async ({
          page,
          browser,
        }) => {
          const { link } = await inviteAParent(browser)
          await page.setViewportSize({ width: 360, height: 740 })
          await prefer(page, language, theme)

          await page.goto(link)
          await expect(page.getByTestId('invited.yes')).toBeVisible()
          await expect(page.locator('html')).toHaveAttribute('lang', language)
          await expectNoOverflow(page, 'invited')
          await expectLargeTargets(page)
          await expectNoSeriousViolations(page)

          await page.getByTestId('invited.no').click()
          await expect(page.getByTestId('who.person').first()).toBeVisible()
          await expectNoOverflow(page, 'who')
          await expectLargeTargets(page)
          await expectNoSeriousViolations(page)

          await page.getByTestId('search.field').locator('input').fill('zandrobar')
          await expect(page.getByTestId('search.count')).not.toBeEmpty()
          await expectNoOverflow(page, 'who, with results')
          await expectLargeTargets(page)
          await expectNoSeriousViolations(page)
        })
      }
    }

    test('test_the_questions_at_200_percent_still_fit', async ({ page, browser }) => {
      const { link } = await inviteAParent(browser)
      await page.setViewportSize({ width: 390, height: 844 })
      await page.goto(link)
      await expect(page.getByTestId('invited.yes')).toBeVisible()
      await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))
      await expectNoOverflow(page, 'invited')

      await page.getByTestId('invited.no').click()
      await expect(page.getByTestId('who.person').first()).toBeVisible()
      await expectNoOverflow(page, 'who')
    })
  })

  test.describe('on a device that already entered', () => {
    test.use({ storageState: UNLOCKED_STATE })

    /** The page of a living parent of the root, with the invitation open. */
    async function openInvitation(page: Page) {
      await page.goto(`${FAMILY.path}/tiempo/la-linea`)
      await page.getByTestId('thread.person').nth(1).getByRole('link').click()
      await page.getByTestId('person.invite').click()
      await expect(page.getByTestId('invite.passphrase')).toBeVisible()
    }

    test('test_an_invitation_is_asked_on_a_device_with_a_viewer_and_changes_nothing_alone', async ({
      page,
      browser,
    }) => {
      const { link, name } = await inviteAParent(browser)
      await page.goto(link)
      await expect(page.getByTestId('invited.title')).toHaveText(`¿Eres ${name}?`)
      expect(await remembered(page)).toBe('')

      await page.getByTestId('invited.no').click()
      await expectNoQuestion(page)
      await expect(ancestors(page)).toHaveText('384')
      await expect(whoLooks(page)).toContainText('Solo miras')
      await expect(wayBackToYourself(page)).toHaveCount(0)
      await expect(page).toHaveURL(FAMILY.path)
    })

    test('test_an_invitation_goes_to_the_device_without_the_passphrase_and_only_for_the_living', async ({
      page,
    }) => {
      // What the device offers does not depend on the machine that runs the suite.
      await page.addInitScript(() => {
        const handed: ShareData[] = []
        const copied: string[] = []
        Object.assign(globalThis, { handed, copied })
        Object.defineProperties(navigator, {
          canShare: { value: ({ files }: ShareData) => files === undefined },
          share: { value: async (data: ShareData) => void handed.push({ ...data }) },
          clipboard: { value: { writeText: async (text: string) => copied.push(text) } },
        })
      })
      await openInvitation(page)
      const link = await page.getByTestId('invite.address').innerText()
      await page.getByTestId('invite.send').click()
      await page.getByTestId('invite.copy').click()
      await expect(page.getByTestId('invite.notice')).toHaveText('Invitación copiada.')

      const message = `Te invito al árbol de nuestra familia. Abre el enlace y lo verás desde tu lugar.\n${link}`
      const device = await page.evaluate(() => {
        const { handed, copied } = globalThis as unknown as Record<string, unknown[]>
        return { handed, copied }
      })
      // A text alone: no image, and never a link in a field of its own.
      expect(device).toEqual({ handed: [{ text: message }], copied: [message] })
      expect(message).not.toContain(FAMILY.passphrase)
      await page.keyboard.press('Escape')
      await expect(page.getByTestId('person.invite')).toBeFocused()

      // Somebody who died has no invitation.
      await page.goto(`${FAMILY.path}/tiempo/la-linea`)
      await page.getByTestId('thread.person').last().getByRole('link').click()
      await expect(page.getByTestId('person.family')).toBeVisible()
      await expect(page.getByTestId('person.invite')).toHaveCount(0)
    })

    for (const language of LANGUAGES) {
      for (const theme of THEMES) {
        test(`test_the_invitation_fits_and_is_accessible_${language}_${theme}`, async ({
          page,
        }) => {
          await page.setViewportSize({ width: 360, height: 740 })
          await prefer(page, language, theme)
          await openInvitation(page)
          await expect(page.locator('html')).toHaveAttribute('lang', language)
          await expectNoOverflow(page, 'invitation')
          await expectLargeTargets(page)
          await expectNoSeriousViolations(page)
        })
      }
    }

    test('test_the_invitation_at_200_percent_still_fits', async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 })
      await openInvitation(page)
      await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))
      await expectNoOverflow(page, 'invitation')
    })
  })
})
