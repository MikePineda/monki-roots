import {
  cutWords,
  expectLargeTargets,
  expectNoOverflow,
  expectNoSeriousViolations,
} from '../accessibility.ts'
import type { Page } from '@playwright/test'
import { entryFamily } from '../family.ts'
import { comeInAtItsAddress, expectNoLink, keeperOf, typeName } from '../first_visit.ts'
import { expect, test } from '../fixtures.ts'
import { tabKey } from '../keyboard.ts'
import { LANGUAGES, prefer, THEMES } from '../preferences.ts'

// A trace holds the address of a page, and the first one has the secret of a link.
test.use({ trace: 'off', storageState: { cookies: [], origins: [] } })

/** The living father of the root, as the export has him, and his parents. */
const FATHER = 'Quimbo Tarnáblix van der Krell'
/** Far down the file, where a column of the served snapshot read as rows says nothing true. */
const GODFATHER = { id: 'S000253', name: 'Quimbo del Skrindle Tarnáblix', father: 'Tavrik' }
/** Nobody of the tree, with the surnames of a couple of it. */
const CHILD = 'Pim Tarnáblix Quándrel'
/** Another child of theirs: the journeys of this file share the inbox of one tree. */
const SIBLING = 'Bram Tarnáblix Quándrel'

/** The service worker has all of the app, which then opens without a connection. */
async function appIsSaved(page: Page): Promise<void> {
  await expect
    .poll(() =>
      page.evaluate(async () => {
        if (navigator.serviceWorker.controller === null) return false
        const { assetGroups } = await (await fetch('/ngsw.json?ngsw-bypass')).json()
        const { urls } = assetGroups.find(({ name }: { name: string }) => name === 'app')
        const saved = await Promise.all(urls.map((url: string) => caches.match(url)))
        return saved.every((response) => response !== undefined)
      })
    )
    .toBe(true)
}

test.describe('J26 coming in by a link of the family', () => {
  test('test_a_relative_of_the_tree_finds_themselves_and_whoever_keeps_it_reads_the_answer', async ({
    page,
    browser,
    browserName,
  }, { project }) => {
    const family = entryFamily(project.name)
    const keeper = await keeperOf(browser, project.name)
    const { address } = await keeper.link()
    const redeemed: string[] = []
    page.on('request', (request) => {
      if (request.url().endsWith('/redeem')) redeemed.push(request.method())
    })

    await page.goto(address)
    await expect(page.getByTestId('entry.title')).toHaveText('Este es el árbol de tu familia')
    await expect(page.getByText(/Quorina|Quimbo/)).toHaveCount(0)
    expect(redeemed, 'reading the link uses nothing').toEqual([])
    await page.getByTestId('entry.enter').click()

    await expect(page.getByTestId('entry.title')).toHaveText('¿De qué lado de la familia eres?')
    await expect(page.getByTestId('entry.title')).toBeFocused()
    expect(redeemed).toEqual(['POST'])
    await expectNoLink(page, address)
    await page.getByTestId('entry.side.paternal').click()

    await typeName(page, FATHER.toLowerCase())
    const him = page.getByTestId('entry.name.candidate').first()
    await expect(him).toContainText(FATHER)
    await expect(page.getByTestId('entry.name.count')).toContainText(/respuestas? posibles?/)
    await expect(him).toContainText('Papás: Yortu Tarnáblix van der Krell')
    await expectNoLink(page, address)
    // The keyboard reaches the answer from the field: past the button that empties it.
    await page.getByTestId('entry.name.field').locator('input').focus()
    await page.keyboard.press(tabKey(browserName))
    await page.keyboard.press(tabKey(browserName))
    await expect(him).toBeFocused()
    await page.keyboard.press('Enter')

    await expect(page.getByTestId('entry.title')).toHaveText('¿Eres tú?')
    await page.getByTestId('entry.confirm.no').click()
    await expect(page.getByTestId('entry.name.field').locator('input')).toHaveValue(
      FATHER.toLowerCase()
    )
    await him.click()
    await page.getByTestId('entry.confirm.yes').click()

    await expect(page.getByTestId('entry.title')).toHaveText('Listo, Quimbo. Así te ve el árbol')
    await expect(page.getByTestId('entry.result.outcome')).toHaveText(
      'Ya le avisamos a quien cuida el árbol.'
    )
    await expect(page.getByTestId('entry.result.album')).toContainText('Yortu')
    await expectNoLink(page, address)
    await page.getByTestId('entry.result.enter').click()
    await expect(page.getByTestId('cover.fact')).toBeVisible()
    await expect(page).toHaveURL(family.path)
    await expectNoLink(page, address)

    await page.goto(`${family.path}/tu`)
    await expect(page.getByTestId('you.who')).toContainText(FATHER)
    await expect(page.getByTestId('you.told')).toContainText(FATHER.toLowerCase())
    await expect(page.getByTestId('you.closeDetail')).toContainText('el enlace de la familia')

    const inbox = await keeper.context.newPage()
    await inbox.goto(`${family.path}/tu/buzon`)
    await inbox.getByTestId('inbox.list.entries').click()
    await expect(inbox.getByTestId('inbox.card').filter({ hasText: FATHER }).first()).toBeVisible()

    // The same address again, by somebody who is inside: they just come in.
    await page.goto(address)
    await expect(page.getByTestId('cover.fact')).toBeVisible()
    expect(redeemed).toEqual(['POST'])
    await expectNoLink(page, address)
    await keeper.close()
  })

  test('test_the_child_of_a_couple_goes_back_reloads_and_ends_with_the_tree_drawn_from_them', async ({
    page,
    browser,
  }, { project }) => {
    const family = entryFamily(project.name)
    const keeper = await keeperOf(browser, project.name)
    const { address } = await keeper.link()
    await comeInAtItsAddress(page, address, 'both')
    await typeName(page, CHILD)
    const parents = page.getByTestId('entry.name.parents').filter({ hasText: FATHER }).first()
    await parents.click()
    await expect(page.getByTestId('entry.confirm')).toBeVisible()
    await page.goBack()
    await expect(page.getByTestId('entry.name.field').locator('input')).toHaveValue(CHILD)
    await page.goBack()
    await expect(page.getByTestId('entry.side.both')).toBeVisible()
    await expectNoLink(page, address)
    await page.goForward()
    await expect(parents).toBeVisible()

    // What was typed is nowhere but in the page: a reload asks from the start, already inside.
    await page.reload()
    await expect(page.getByTestId('entry.side')).toBeVisible()
    await expectNoLink(page, address)
    await page.getByTestId('entry.side.unknown').click()
    await typeName(page, CHILD)
    await parents.click()
    await expect(page.getByTestId('entry.title')).toHaveText('¿Ellos son tus papás?')
    await page.getByTestId('entry.confirm.yes').click()
    await expect(page.getByTestId('entry.title')).toContainText('Así te ve el árbol')
    await page.getByTestId('entry.result.enter').click()
    await expect(page.getByTestId('cover.fact')).toBeVisible()
    await page.goto(`${family.path}/tu`)
    await expect(page.getByTestId('you.who')).toContainText(/Hijo o hija de Quimbo/)

    // They correct it, and the new answer takes the place of the old one.
    await page.getByTestId('you.who').getByRole('button').click()
    await page.getByTestId('entry.side.unknown').click()
    await typeName(page, 'Xandor Quibble')
    await page.getByTestId('entry.name.notHere').click()
    await page.getByTestId('entry.people.nobody').click()
    await page.getByTestId('entry.words.field').locator('textarea').fill('Soy su vecino')
    await page.getByTestId('entry.words.next').click()
    await expect(page.getByTestId('entry.result.outcome')).toContainText('Ya le avisamos')
    const inbox = await keeper.context.newPage()
    await inbox.goto(`${family.path}/tu/buzon`)
    await inbox.getByTestId('inbox.list.entries').click()
    await expect(inbox.getByTestId('inbox.card').filter({ hasText: 'Soy su vecino' })).toHaveCount(
      1
    )
    await expect(inbox.getByTestId('inbox.card').filter({ hasText: CHILD })).toHaveCount(0)
    await keeper.close()
  })

  test('test_whoever_does_not_show_up_says_what_somebody_they_know_is_to_them', async ({
    page,
    browser,
  }, { project }) => {
    const family = entryFamily(project.name)
    const keeper = await keeperOf(browser, project.name)
    const { address } = await keeper.link()
    await comeInAtItsAddress(page, address, 'unknown')
    await typeName(page, 'Xandor Quibble')
    await expect(page.getByTestId('entry.name.none')).toBeVisible()
    await page.getByTestId('entry.name.notHere').click()
    await page.getByTestId('entry.people.field').locator('input').fill('Krellia van der Krell Vex')
    await page.getByTestId('entry.people.one').filter({ hasText: 'Krellia' }).first().click()
    await page.getByTestId('entry.kinship.grandmother').click()
    await page.getByTestId('entry.through.mm').click()
    await page.getByTestId('entry.partner.other').click()
    await expect(page.getByTestId('entry.title')).toContainText('Así te ve el árbol')
    await expect(page.getByTestId('entry.result.oneSide')).toContainText('no está aquí')
    await expectNoLink(page, address)
    await keeper.close()
  })

  test('test_a_godchild_sees_the_tree_from_whom_they_chose_and_is_never_taken_for_them', async ({
    page,
    browser,
    browserName,
    context,
  }, { project }) => {
    const family = entryFamily(project.name)
    const keeper = await keeperOf(browser, project.name)
    const { address } = await keeper.link()
    await comeInAtItsAddress(page, address, 'unknown')
    await typeName(page, 'Zandor Quibble')
    await page.getByTestId('entry.name.notHere').click()
    await page.getByTestId('entry.people.field').locator('input').fill(GODFATHER.name)
    await page.getByTestId('entry.people.one').filter({ hasText: GODFATHER.name }).first().click()
    await page.getByTestId('entry.kinship.other').click()
    await page.getByTestId('entry.words.field').locator('textarea').fill('Soy su ahijado')
    await page.getByTestId('entry.words.next').click()

    await expect(page.getByTestId('entry.title')).toHaveText('Listo. Ya puedes entrar')
    await expect(page.getByTestId('entry.result.drawn')).toHaveText(
      `El árbol se dibuja desde ${GODFATHER.name}, a quien escogiste.`
    )
    await expect(page.getByTestId('entry.result.words')).toContainText('Soy su ahijado')
    await expect(page.getByTestId('entry.result.outcome')).toContainText('Ya le avisamos')
    await page.getByTestId('entry.result.enter').click()

    const isDrawnFromHim = async () => {
      await expect(page.locator('rt-album')).toContainText(GODFATHER.father)
      await expect(page.getByTestId('cover.fact')).toBeVisible()
      await expect(page.locator('main')).not.toContainText(/Hola|Tú eres|tus? (papá|abuel|antepas)/)
    }
    await isDrawnFromHim()
    await page.reload()
    await isDrawnFromHim()
    if (browserName !== 'webkit') {
      await appIsSaved(page)
      await context.setOffline(true)
      await page.goto(family.path)
      await isDrawnFromHim()
      await context.setOffline(false)
    }
    await page.goto(`${family.path}/persona/${GODFATHER.id}`)
    await expect(page.locator('main')).toContainText('El árbol se dibuja desde aquí.')
    await expect(page.locator('main')).not.toContainText('Eres tú')

    const inbox = await keeper.context.newPage()
    await inbox.goto(`${family.path}/tu/buzon`)
    await inbox.getByTestId('inbox.list.entries').click()
    const card = inbox.getByTestId('inbox.card').filter({ hasText: 'Zandor Quibble' })
    await expect(card).toContainText('Soy su ahijado')
    await expect(card).toContainText(GODFATHER.name)

    // Corrected to somebody of the tree, it speaks to them again.
    await page.goto(`${family.path}/tu`)
    await expect(page.getByTestId('you.who')).toContainText('No sales en el árbol.')
    await page.getByTestId('you.who').getByRole('button').click()
    await page.getByTestId('entry.side.unknown').click()
    await typeName(page, FATHER)
    await page.getByTestId('entry.name.candidate').first().click()
    await page.getByTestId('entry.confirm.yes').click()
    await page.getByTestId('entry.result.enter').click()
    await expect(page.locator('main')).toContainText('Hola, Quimbo')
    await keeper.close()
  })

  test('test_a_withdrawn_link_opens_nothing_and_a_guest_is_never_shown_the_door_of_the_keeper', async ({
    page,
    browser,
  }, { project }) => {
    const family = entryFamily(project.name)
    const keeper = await keeperOf(browser, project.name)
    const { address, withdraw } = await keeper.link()
    await withdraw()
    await page.goto(address)
    await page.getByTestId('entry.enter').click()
    await expect(page.getByTestId('entry.closed')).toContainText('Pídele uno nuevo')
    await expect(page.locator('main').locator('input, button')).toHaveCount(0)
    await expectNoLink(page, address)

    // Another one in the same tab begins again.
    const other = await keeper.link()
    await page.goto(other.address)
    await page.getByTestId('entry.enter').click()
    await expect(page.getByTestId('entry.side')).toBeVisible()
    await page.goto(`${family.path}/lugares`)
    await expect(page.getByTestId('entry.side')).toBeVisible()
    await keeper.close()
  })

  test('test_a_guest_is_a_guest_with_the_app_closed_without_a_connection_and_on_an_old_link', async ({
    page,
    browser,
    browserName,
    context,
  }, { project }) => {
    const family = entryFamily(project.name)
    const keeper = await keeperOf(browser, project.name)
    const { address, withdraw } = await keeper.link()
    await page.goto(address)
    await page.getByTestId('entry.enter').click()
    await expect(page.getByTestId('entry.side')).toBeVisible()

    // They never said who they are: an old link asks their questions and not its own.
    await page.goto(`${family.path}?ancestor=S000004&through=f`)
    await expect(page.getByTestId('entry.side')).toBeVisible()
    await expect(page.getByTestId('invited.yes')).toHaveCount(0)

    // The app opens without a connection only where a service worker has it.
    if (browserName !== 'webkit') {
      await appIsSaved(page)
      await context.setOffline(true)
      await page.goto(`${family.path}/lugares`)
      await expect(page.getByTestId('entry.side.paternal')).toBeVisible()
      await expect(page.getByTestId('who.notNow')).toHaveCount(0)
      await context.setOffline(false)
    }

    // Withdrawn while the app was closed: a new page finds the tree locked.
    await page.close()
    await withdraw()
    const later = await context.newPage()
    await later.goto(family.path)
    await expect(later.getByTestId('entry.again')).toContainText('abre tu enlace')
    await expect(later.getByTestId('unlock.form')).toHaveCount(0)
    // Whoever keeps the tree is not shut out by a link that was opened here once.
    await later.getByTestId('entry.keeper').click()
    await expect(later.getByTestId('unlock.form')).toBeVisible()
    await keeper.close()
  })

  test('test_every_word_stays_whole_at_200_percent_and_every_screen_fits', async ({
    page,
    browser,
  }, { project }) => {
    const family = entryFamily(project.name)
    const keeper = await keeperOf(browser, project.name)
    const { address } = await keeper.link()
    await page.setViewportSize({ width: 360, height: 740 })
    await page.addInitScript(() => {
      document.addEventListener('DOMContentLoaded', () => {
        document.documentElement.style.fontSize = '200%'
      })
    })
    const check = async (id: string) => {
      await expect(page.getByTestId(id).first()).toBeVisible()
      await expectNoOverflow(page, id)
      await expectLargeTargets(page)
      expect(await cutWords(page.locator('main'))).toEqual([])
    }
    await page.goto(address)
    await check('entry.welcome')
    await page.getByTestId('entry.enter').click()
    await check('entry.side.paternal')
    await page.getByTestId('entry.side.both').click()
    await check('entry.name.how')
    await typeName(page, FATHER)
    await check('entry.name.candidate')
    await page.getByTestId('entry.name.candidate').first().click()
    await check('entry.confirm')
    await page.goBack()
    await page.getByTestId('entry.name.notHere').click()
    await check('entry.people.one')
    await page.getByTestId('entry.people.one').nth(1).click()
    await check('entry.kinship')
    await page.getByTestId('entry.kinship.other').click()
    await check('entry.words')
    await page.goBack()
    await page.getByTestId('entry.kinship.me').click()
    await check('entry.result.album')
    await keeper.close()
  })

  for (const [at, theme] of THEMES.entries()) {
    test(`test_axe_finds_nothing_on_any_question_${theme}`, async ({ page, browser, baseURL }, {
      project,
    }) => {
      const family = entryFamily(project.name)
      const keeper = await keeperOf(browser, project.name)
      const { address } = await keeper.link()
      await prefer(page, LANGUAGES[at], theme)
      const check = async (id: string) => {
        await expect(page.getByTestId(id).first()).toBeVisible()
        await expectNoSeriousViolations(page)
      }
      await page.goto(address)
      await check('entry.welcome')
      await page.getByTestId('entry.enter').click()
      await check('entry.side.paternal')
      await page.getByTestId('entry.side.both').click()
      await check('entry.name.how')
      await typeName(page, SIBLING)
      await check('entry.name.parents')
      await page.getByTestId('entry.name.notHere').click()
      await check('entry.people.one')
      await page.getByTestId('entry.people.one').nth(1).click()
      await check('entry.kinship')
      await page.getByTestId('entry.kinship.father').click()
      await check('entry.partner')
      await page.getByTestId('entry.partner.one').first().click()
      await check('entry.result.album')
      await keeper.close()
    })
  }
})
