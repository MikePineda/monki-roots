import type { Browser, BrowserContext, Page } from '@playwright/test'
import { inboxFamily, type Family } from './family.ts'
import { expect } from './fixtures.ts'
import { comeInAsKeeper, comeInBy, fakeDevice, lastInvitation } from './inviting.ts'

/** What a guest says about themselves in the journeys of the inbox: nobody of the tree. */
export const GUEST = { name: 'Brixa Solmarín', words: 'soy ahijada de la abuela' }

/** Whoever keeps a tree and somebody they invited, each on a device of their own. */
export interface InboxStory {
  family: Family
  keeper: Page
  guest: Page
  close: () => Promise<void>
}

/**
 * The keeper makes a link, somebody comes in by it and says who they are in their own words.
 * In a tree made for this try, which no other journey reads.
 */
export async function inboxStory(
  browser: Browser,
  baseURL: string,
  project: string
): Promise<InboxStory> {
  const family = await inboxFamily(project)
  const home = await comeInAsKeeper(browser, baseURL, family)
  const keeper = await home.newPage()
  await fakeDevice(keeper, 'copy')
  await keeper.goto(`${family.path}/tu`)
  await keeper.getByTestId('you.invite').click()
  await keeper.getByTestId('invite.copy').click()
  await expect(keeper.getByTestId('invite.handed')).not.toBeEmpty()
  const { secret } = await lastInvitation(keeper, family)
  await keeper.keyboard.press('Escape')

  const theirs: BrowserContext = await comeInBy(browser, baseURL, secret, family)
  const said = await theirs.request.put(`${family.api}/visitor`, {
    data: {
      ...{ name: GUEST.name, side: 'maternal' },
      identity: { kind: 'other', personId: null, note: GUEST.words },
    },
  })
  expect(said.status()).toBe(200)
  const guest = await theirs.newPage()
  return {
    ...{ family, keeper, guest },
    close: async () => {
      await theirs.close()
      await home.close()
    },
  }
}

/** Opens the page of somebody of the tree from the search, and gives the name on it. */
export async function openSomebody(page: Page, family: Family): Promise<string> {
  await page.goto(`${family.path}/buscar`)
  await page.getByTestId('search.field').locator('input').fill('yortu')
  await page.getByTestId('people.person').first().click()
  await expect(page.getByTestId('person.header')).toBeVisible()
  return (await page.getByTestId('person.header').getByRole('heading').first().innerText()).trim()
}

/** Writes a note in the sheet that the page offers and sends it. */
export async function sendNote(page: Page, text: string): Promise<void> {
  await page.getByTestId('note.offer').click()
  await page.getByTestId('note.text').locator('textarea').fill(text)
  await page.getByTestId('note.send').click()
}
