import type { Page } from '@playwright/test'
import {
  expectLargeTargets,
  expectNoOverflow,
  expectNoSeriousViolations,
} from '../accessibility.ts'
import { FAMILY, FIRST_VISIT_STATE, UNLOCKED_STATE, VIEWER_KEY } from '../family.ts'
import { expect, test } from '../fixtures.ts'
import { tabKey } from '../keyboard.ts'
import { prefer } from '../preferences.ts'
import { aGrandparentOfTheRoot, inviteADescendant } from '../who.ts'

const ancestors = (page: Page) => page.getByTestId('cover.ancestors').locator('dd')
const remembered = (page: Page) => page.evaluate((key) => localStorage.getItem(key), VIEWER_KEY)
const field = (page: Page) => page.getByTestId('search.field').locator('input')
/** Whatever is left of an id that only a device has, written or as an address encodes it. */
const OF_THE_DEVICE = /device\S{0,9}(you|between)|descendant\S{0,9}[123]\b/i

/** Nothing of the viewer that the tree does not have is in the page or in its address. */
async function expectNothingOfTheDevice(page: Page) {
  expect(page.url()).not.toMatch(OF_THE_DEVICE)
  expect(await page.locator('body').innerHTML()).not.toMatch(OF_THE_DEVICE)
}

/** The notice over every page: a label and a name, each in an element of its own. */
async function expectSeenAsDescendant(page: Page, words: string, name: string) {
  const notice = page.getByTestId('viewer.notice')
  await expect(notice).toContainText(words)
  await expect(notice).toContainText(name)
}

/** "I am not in the tree", and somebody of it found by their name. */
async function sayWhoIsInTheTree(page: Page, name: string) {
  await page.getByTestId('who.outside').click()
  await expect(page.getByTestId('outsider.title')).toBeFocused()
  await field(page).fill(name)
  await expect(page.getByTestId('search.count')).not.toBeEmpty()
  await page.getByTestId('who.person').filter({ hasText: name }).first().click()
  await expect(page.getByTestId('outsider.relation')).toHaveText(`¿Qué es ${name} para ti?`)
}

test.describe('J21 somebody who is not in the tree', () => {
  test.describe('on a device that entered and was never asked', () => {
    test.use({ storageState: FIRST_VISIT_STATE })

    test('test_a_grandchild_of_somebody_in_the_tree_sees_it_from_themselves_until_it_is_locked', async ({
      page,
      browser,
    }) => {
      const grandparent = await aGrandparentOfTheRoot(browser)
      await page.goto(FAMILY.path)
      await expect(page.getByTestId('who.title')).toHaveText('¿Quién eres?')
      await expect(page.getByTestId('who.outside')).toHaveText('No estoy en el árbol')
      const [, root] = /como (.+)\.$/.exec(
        (await page.getByTestId('who.notNowMeans').innerText()).trim()
      )!

      // Another question in the place of the first: one heading, and no name is asked.
      await page.getByTestId('who.outside').click()
      await expect(page.getByTestId('outsider.title')).toHaveText(
        '¿Quién de tu familia está en el árbol?'
      )
      await expect(page.getByTestId('outsider.title')).toBeFocused()
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
      await expect(page.getByTestId('who.person')).toHaveCount(12)
      await expect(page.getByTestId('nav')).toHaveCount(0)
      await expectNoSeriousViolations(page)
      // The way back is there, and it changes nothing.
      await page.getByTestId('outsider.back').click()
      await expect(page.getByTestId('who.title')).toBeFocused()
      expect(await remembered(page)).toBeNull()

      await sayWhoIsInTheTree(page, grandparent)
      await expect(page.getByTestId('outsider.relation')).toBeFocused()
      await expect(page.locator('input, textarea, select')).toHaveCount(0)
      await expectNoSeriousViolations(page)
      expect(await remembered(page)).toBeNull()
      await expect(page.getByTestId('outsider.is.2')).toHaveText(/^\s*Es mi abuel[ao]\s*$/)
      await page.getByTestId('outsider.is.2').click()

      // The cover, from somebody the tree does not have.
      await expectSeenAsDescendant(page, 'Ves el árbol como descendiente de', grandparent)
      await expect(page.getByTestId('viewer.oneSide')).toHaveText(
        `Este árbol solo conoce a la familia de ${grandparent}. El otro lado de tu familia no está aquí.`
      )
      await expect(ancestors(page)).not.toHaveText('384')
      await expect(page).toHaveURL(FAMILY.path)
      await expect(page.getByTestId('cover.failed')).toHaveCount(0)
      await expectNothingOfTheDevice(page)
      await expectNoSeriousViolations(page)
      const ownAncestors = await ancestors(page).innerText()

      // The root of the tree is a cousin now.
      await page.getByTestId('nav').getByRole('link', { name: 'Buscar' }).click()
      await field(page).fill(root)
      await page.getByTestId('people.person').filter({ hasText: root }).first().click()
      await expect(page.getByTestId('person.header')).toContainText(/Es tu prim[ao] herman[ao]\./)
      await expectNothingOfTheDevice(page)

      // The fan draws half of a family and says why, without calling it a gap to fill.
      await page.goto(`${FAMILY.path}/abanico`)
      await expect(page.getByTestId('fan.known')).toBeVisible()
      await expect(page.getByTestId('viewer.oneSide')).toHaveCount(1)
      await expect(page.getByTestId('fan.empty')).toHaveCount(0)
      await expectNothingOfTheDevice(page)
      await expectNoSeriousViolations(page)

      // A reload keeps it.
      await page.goto(FAMILY.path)
      await page.reload()
      await expect(page.getByTestId('who.title')).toHaveCount(0)
      await expectSeenAsDescendant(page, 'Ves el árbol como descendiente de', grandparent)
      await expect(ancestors(page)).toHaveText(ownAncestors)

      // A lock forgets it, and the next visit is asked again.
      await page.getByTestId('nav.more').click()
      await page.getByTestId('more.close').click()
      await expect(page.getByTestId('unlock.name')).toHaveText(FAMILY.name)
      expect(await remembered(page)).toBeNull()
      const passphrase = page.getByTestId('unlock.passphrase').locator('input')
      await passphrase.fill(FAMILY.passphrase)
      await passphrase.press('Enter')
      await expect(page.getByTestId('who.title')).toHaveText('¿Quién eres?')
      await expect(page.getByTestId('viewer.notice')).toHaveCount(0)
    })

    test('test_the_question_for_somebody_outside_fits_and_is_accessible_in_english_and_dark', async ({
      page,
      browser,
    }) => {
      const grandparent = await aGrandparentOfTheRoot(browser)
      await page.setViewportSize({ width: 360, height: 740 })
      await prefer(page, 'en', 'dark')
      await page.goto(FAMILY.path)
      await expect(page.getByTestId('who.outside')).toHaveText('I am not in the tree')
      await page.getByTestId('who.outside').click()
      await expect(page.getByTestId('outsider.title')).toHaveText(
        'Who of your family is in the tree?'
      )
      await expectNoOverflow(page, 'outside')
      await expectLargeTargets(page)
      await expectNoSeriousViolations(page)

      await field(page).fill(grandparent)
      await expect(page.getByTestId('search.count')).not.toBeEmpty()
      await page.getByTestId('who.person').filter({ hasText: grandparent }).first().click()
      await expect(page.getByTestId('outsider.relation')).toHaveText(
        `What is ${grandparent} to you?`
      )
      await expectNoOverflow(page, 'outside, what the person is')
      await expectLargeTargets(page)
      await expectNoSeriousViolations(page)

      await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))
      await expectNoOverflow(page, 'outside, at 200 percent')
      await page.evaluate(() => (document.documentElement.style.fontSize = ''))
      await page.getByTestId('outsider.is.3').click()
      await expectSeenAsDescendant(page, 'You see the tree as a descendant of', grandparent)
      await expectNoOverflow(page, 'cover of a descendant')
      await expectLargeTargets(page)
      await expectNoSeriousViolations(page)
    })
  })

  test('test_an_invited_child_of_somebody_unlocks_says_it_is_them_and_sees_the_tree_from_there', async ({
    page,
    browser,
    baseURL,
    browserName,
  }) => {
    const { link, name } = await inviteADescendant(browser, 1)
    // The cover of the tree and an id: no name, no number for a child, nothing of the passphrase.
    const address = new URL(link)
    expect(address.origin).toBe(baseURL)
    expect(address.pathname).toBe(FAMILY.path)
    expect([...address.searchParams.keys()]).toEqual(['ancestor'])
    expect(decodeURIComponent(link)).not.toContain(FAMILY.passphrase)
    for (const word of name.split(/\s+/)) expect(decodeURIComponent(link)).not.toContain(word)

    await page.goto(link)
    await expect(page.getByTestId('unlock.name')).toHaveText(FAMILY.name)
    await expect(page.getByText(name)).toHaveCount(0)
    const passphrase = page.getByTestId('unlock.passphrase').locator('input')
    await passphrase.fill(FAMILY.passphrase)
    await passphrase.press('Enter')

    // Asked about somebody who died: the link is still there, and nothing changed yet.
    const question = page.getByTestId('invited.title')
    await expect(question).toHaveText(`¿Eres hijo o hija de ${name}?`)
    await expect(question).toBeFocused()
    await expect(page.getByTestId('nav')).toHaveCount(0)
    expect(page.url()).toBe(link)
    expect(await remembered(page)).toBeNull()
    await expectNoSeriousViolations(page)

    await page.keyboard.press(tabKey(browserName))
    await expect(page.getByTestId('invited.yes')).toBeFocused()
    await expect(page.getByTestId('invited.yes')).toHaveText('Soy yo')
    await page.keyboard.press('Enter')

    await expectSeenAsDescendant(page, 'Ves el árbol como descendiente de', name)
    await expect(page).toHaveURL(FAMILY.path)
    await expectNothingOfTheDevice(page)

    // The same link on the device that answered it goes straight on.
    await page.goto(link)
    await expect(page.getByTestId('cover.fact')).toBeVisible()
    await expect(page.getByTestId('invited.title')).toHaveCount(0)
    await expect(page).toHaveURL(FAMILY.path)
  })

  test.describe('on a device that already entered', () => {
    test.use({ storageState: UNLOCKED_STATE })

    test('test_an_invitation_for_a_grandchild_is_asked_and_somebody_else_changes_nothing', async ({
      page,
      browser,
    }) => {
      const { link, name } = await inviteADescendant(browser, 2)
      expect([...new URL(link).searchParams]).toEqual([
        ['ancestor', expect.any(String)],
        ['generations', '2'],
      ])
      await page.goto(link)
      await expect(page.getByTestId('invited.title')).toHaveText(`¿Eres nieto o nieta de ${name}?`)
      await page.getByTestId('invited.no').click()

      await expect(page.getByTestId('cover.fact')).toBeVisible()
      await expect(ancestors(page)).toHaveText('384')
      await expect(page.getByTestId('viewer.notice')).toHaveCount(0)
      await expect(page).toHaveURL(FAMILY.path)
      expect(await remembered(page)).toBe('')

      // A distance that no descendant has asks nothing, and is taken out of the address.
      await page.goto(`${link.replace('generations=2', 'generations=4')}`)
      await expect(page.getByTestId('cover.fact')).toBeVisible()
      await expect(page.getByTestId('invited.title')).toHaveCount(0)
      await expect(page).toHaveURL(FAMILY.path)
    })

    test('test_the_invitation_for_a_descendant_fits_and_is_accessible', async ({ page }) => {
      await page.setViewportSize({ width: 360, height: 740 })
      await page.goto(`${FAMILY.path}/hilo`)
      await page.getByTestId('thread.person').last().getByRole('link').click()
      await page.getByTestId('person.inviteDescendant').click()
      await expect(page.getByTestId('invite.passphrase')).toBeVisible()
      await page.getByTestId('inviteDescendant.who.3').click()
      await expect(page.getByTestId('invite.address')).toContainText('generations=3')
      await expectNoOverflow(page, 'invitation for a descendant')
      await expectLargeTargets(page)
      await expectNoSeriousViolations(page)

      await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))
      await expectNoOverflow(page, 'invitation for a descendant, at 200 percent')
      await page.keyboard.press('Escape')
      await expect(page.getByTestId('person.inviteDescendant')).toBeFocused()
    })
  })
})
