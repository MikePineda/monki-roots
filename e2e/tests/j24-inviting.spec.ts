import {
  cutWords,
  expectLargeTargets,
  expectNoOverflow,
  expectNoSeriousViolations,
} from '../accessibility.ts'
import { FAMILY, UNLOCKED_STATE } from '../family.ts'
import { expect, test } from '../fixtures.ts'
import { comeInBy, fakeDevice, handed, lastInvitation } from '../inviting.ts'
import { closeTheTree, openYou } from '../navigation.ts'
import { LANGUAGES, prefer, THEMES } from '../preferences.ts'

const LIST = `${FAMILY.path}/tu/invitaciones`

// A trace holds the requests of a page, and one of them has the secret of a link.
test.use({ trace: 'off' })

test.describe('J24 inviting the family with one link', () => {
  test.use({ storageState: UNLOCKED_STATE })

  test('test_a_link_of_the_keeper_lets_somebody_in_is_counted_and_withdrawing_it_shuts_them_out', async ({
    page,
    browser,
    baseURL,
  }) => {
    await fakeDevice(page, 'share')
    await page.goto(FAMILY.path)
    await openYou(page)
    await page.getByTestId('you.invite').click()
    // Nobody is chosen: one press, and the link is there to send.
    await expect(page.getByTestId('invite.status')).toHaveText('El enlace está listo.')
    await expect(page.getByTestId('invite').locator('input, textarea, select')).toHaveCount(0)
    await expect(page.getByTestId('invite.uses')).toHaveText('Sirve para 50 entradas.')
    await page.getByTestId('invite.share').click()
    await expect.poll(async () => (await handed(page)).length).toBe(1)
    const { message, secret } = await lastInvitation(page)
    expect(message).toMatch(
      /^Este es el árbol de nuestra familia\. .+ sirve hasta el \d+ de [a-z]+\.$/
    )
    expect((await page.content()).includes(secret)).toBe(false)
    expect(page.url().includes(secret)).toBe(false)
    await page.keyboard.press('Escape')
    await expect(page.getByTestId('you.invite')).toBeFocused()

    const relative = await comeInBy(browser, baseURL!, secret)
    const theirs = await relative.newPage()
    await theirs.goto(FAMILY.path)
    await expect(theirs.getByTestId('cover.fact')).toBeVisible()

    // Invited again after a reload, from the page of a person: the same link, which says who came in.
    await page.reload()
    await page.getByTestId('topLine.search').click()
    await page.getByTestId('search.field').locator('input').fill('yortu')
    await page.getByTestId('people.person').first().click()
    await expect(page.getByTestId('person.invite')).toHaveText('Invitar a la familia')
    await page.getByTestId('person.invite').click()
    await expect(page.getByTestId('invite.uses')).toHaveText('Ha entrado 1 de 50.')
    await page.getByTestId('invite.copy').click()
    await expect(page.getByTestId('invite.handed')).toHaveText(
      'Copiado. Ahora pégalo en el chat de tu familia.'
    )
    expect((await lastInvitation(page)).secret === secret, 'the same link').toBe(true)

    await page.getByTestId('invite.list').click()
    await expect(page).toHaveURL(LIST)
    const links = page.getByTestId('invitations.link')
    await expect(links).toHaveCount(1)
    await expect(links).toContainText(/Enlace de hoy\s*Ha entrado 1 de 50\. Vale hasta el/)
    expect((await page.content()).includes(secret)).toBe(false)

    await page.getByTestId('invitations.withdraw').click()
    await expect(page.getByTestId('withdraw.text')).toContainText(
      'Con él se ha entrado 1 vez. Quien entró con él deja de ver el árbol.'
    )
    await page.getByTestId('withdraw.keep').click()
    await expect(page.getByTestId('invitations.withdraw')).toBeFocused()
    await page.getByTestId('invitations.withdraw').click()
    await page.getByTestId('withdraw.confirm').click()
    await expect(page.getByTestId('invitations.said')).toHaveText(
      'Listo. Ese enlace ya no abre el árbol.'
    )
    await expect(links).toContainText('Se retiró el')
    await expect(page.getByTestId('invitations.withdraw')).toHaveCount(0)

    await theirs.goto(FAMILY.path)
    // The way back of a guest is a link: they are never asked for what they do not have.
    await expect(theirs.getByTestId('entry.again')).toBeVisible()
    await expect(theirs.getByTestId('cover.fact')).toHaveCount(0)
    await relative.close()

    // What was withdrawn is not handed out again.
    await page.getByTestId('invitations.invite').click()
    await expect(page.getByTestId('invite.uses')).toHaveText('Sirve para 50 entradas.')
    await page.getByTestId('invite.copy').click()
    await expect(page.getByTestId('invite.handed')).not.toBeEmpty()
    expect((await lastInvitation(page)).secret === secret, 'another link').toBe(false)
  })

  test('test_a_guest_invites_too_sees_only_their_own_and_goes_out_with_the_link_they_came_by', async ({
    page,
    browser,
    baseURL,
  }) => {
    await fakeDevice(page, 'copy')
    await page.goto(LIST)
    await page.getByTestId('invitations.invite').click()
    await page.getByTestId('invite.copy').click()
    await expect(page.getByTestId('invite.handed')).not.toBeEmpty()
    const { secret } = await lastInvitation(page)

    const guest = await comeInBy(browser, baseURL!, secret)
    const theirs = await guest.newPage()
    await fakeDevice(theirs, 'copy')
    await theirs.goto(LIST)
    await expect(theirs.getByTestId('invitations.empty')).toBeVisible()
    await theirs.getByTestId('invitations.invite').click()
    await expect(theirs.getByTestId('invite')).toContainText('le llega a quien cuida el árbol')
    await theirs.getByTestId('invite.copy').click()
    await expect(theirs.getByTestId('invite.handed')).not.toBeEmpty()
    const { secret: second } = await lastInvitation(theirs)
    expect(second === secret).toBe(false)
    await theirs.keyboard.press('Escape')
    await expect(theirs.getByTestId('invitations.link')).toHaveCount(1)
    await expect(theirs.getByTestId('invitations.link')).toContainText('Nadie ha entrado')

    const third = await comeInBy(browser, baseURL!, second)
    const farther = await third.newPage()
    await farther.goto(FAMILY.path)
    await expect(farther.getByTestId('cover.fact')).toBeVisible()

    // Withdrawing the first shuts out whoever came in by it, and by the links they made.
    await page.keyboard.press('Escape')
    await page.getByTestId('invitations.withdraw').click()
    await page.getByTestId('withdraw.confirm').click()
    await expect(page.getByTestId('invitations.said')).not.toBeEmpty()
    for (const shut of [theirs, farther]) {
      await shut.goto(FAMILY.path)
      await expect(shut.getByTestId('entry.again')).toBeVisible()
    }
    await guest.close()
    await third.close()
  })

  test('test_where_nothing_can_be_shared_the_link_is_copied_or_else_shown_to_be_copied_by_hand', async ({
    page,
  }) => {
    await fakeDevice(page, 'nothing')
    await page.goto(LIST)
    await page.getByTestId('invitations.invite').click()
    await expect(page.getByTestId('invite.copy')).toBeVisible()
    await expect(page.getByTestId('invite.share')).toHaveCount(0)
    await page.getByTestId('invite.copy').click()
    await expect(page.getByTestId('invite.handed')).toContainText('Selecciona este enlace')
    const shown = (await page.getByTestId('invite.address').innerText()).trim()
    expect(new URL(shown).hash.length > 20, 'the whole link is there').toBe(true)
    await expectNoOverflow(page, 'a link to copy by hand')

    // One of another tree, whose day came: any page of the app takes it away.
    const old = 'monkiroots:living-link:moor'
    await page.evaluate((key) => localStorage.setItem(key, '{}'), old)
    await page.reload()
    await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), old)).toBeNull()

    // The device keeps its link until the tree is locked, also when nobody asked again.
    const keepsLink = () =>
      page.evaluate(() => JSON.stringify({ ...localStorage }).includes('mr_in_'))
    expect(await keepsLink()).toBe(true)
    await page.goto(FAMILY.path)
    await closeTheTree(page)
    await expect(page.getByTestId('unlock.name')).toBeVisible()
    expect(await keepsLink()).toBe(false)
  })

  for (const language of LANGUAGES) {
    for (const theme of THEMES) {
      test(`test_inviting_fits_and_is_accessible_${language}_${theme}`, async ({ page }) => {
        await page.setViewportSize({ width: 360, height: 740 })
        await prefer(page, language, theme)
        await fakeDevice(page, 'share')
        const look = async (what: string) => {
          await expect(page.locator('html')).toHaveAttribute('lang', language)
          await expectNoOverflow(page, what)
          await expectLargeTargets(page)
          await expectNoSeriousViolations(page)
        }
        await page.goto(LIST)
        await expect(page.getByTestId('invitations.empty')).toBeVisible()
        await look('no links')
        await page.getByTestId('invitations.invite').click()
        await expect(page.getByTestId('invite.share')).toBeVisible()
        await look('the link is ready')

        await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))
        await expectNoOverflow(page, 'the link is ready, at 200 percent')
        expect(await cutWords(page.getByTestId('invite'))).toEqual([])
        await page.keyboard.press('Escape')
        await expect(page.getByTestId('invitations.link')).toBeVisible()
        await expectNoOverflow(page, 'a link of the list, at 200 percent')
        expect(await cutWords(page.locator('main'))).toEqual([])
        await page.getByTestId('invitations.withdraw').click()
        await expect(page.getByTestId('withdraw.confirm')).toBeVisible()
        await expectNoOverflow(page, 'withdrawing, at 200 percent')
        expect(await cutWords(page.getByTestId('withdraw'))).toEqual([])

        await page.evaluate(() => (document.documentElement.style.fontSize = ''))
        await look('withdrawing')
        await page.getByTestId('withdraw.keep').click()
        await look('a link of the list')
      })
    }
  }
})
