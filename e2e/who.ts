import type { Browser, Page } from '@playwright/test'
import { decodeSnapshot } from '@monkiroots/shared'
import { FAMILY, UNLOCKED_STATE } from './family.ts'
import { expect } from './fixtures.ts'

/**
 * "Not now" to what a tree asks a device it does not know, for a journey that enters on its
 * way to something else: the tree stays as its root sees it.
 */
export async function sayNotNow(page: Page): Promise<void> {
  await page.getByTestId('who.notNow').click()
}

/**
 * The page of a step of the longest line of the tree, on a device that is inside, and what
 * an old link was made of: the id in its address and the name it shows.
 */
async function onTheLine(browser: Browser, step: number | 'oldest') {
  const inside = await browser.newContext({ storageState: UNLOCKED_STATE })
  try {
    const page = await inside.newPage()
    await page.goto(`${FAMILY.path}/tiempo/la-linea`)
    const steps = page.getByTestId('thread.person')
    await (step === 'oldest' ? steps.last() : steps.nth(step)).getByRole('link').click()
    await expect(page.getByTestId('person.family')).toBeVisible()
    const name = await page.getByTestId('person.header').getByRole('heading').innerText()
    const id = decodeURIComponent(new URL(page.url()).pathname.split('/').at(-1)!)
    const snapshot = await inside.request.get(`${FAMILY.api}/snapshot`)
    const { persons } = decodeSnapshot(await snapshot.json())
    const { gender } = persons.find((person) => person.id === id)!
    return { id, name: name.trim(), gender, cover: new URL(FAMILY.path, page.url()).href }
  } finally {
    await inside.close()
  }
}

/**
 * A link for a living parent of the root, as the app wrote them until one link let the whole
 * family in. Relatives have links like it in their chats, so it is written here by hand. And
 * the name the page shows.
 */
export async function linkForAParent(browser: Browser): Promise<{ link: string; name: string }> {
  const { id, name, cover } = await onTheLine(browser, 1)
  return { link: `${cover}?you=${encodeURIComponent(id)}`, name }
}

/** The id of an ancestor who died long ago, as the address of their page has it. */
export async function anAncestorWhoDied(browser: Browser): Promise<string> {
  return (await onTheLine(browser, 'oldest')).id
}

/**
 * A grandparent of the root, by the name the tree shows: the second step up its longest
 * line. Somebody the tree does not have can say they are a grandchild of this person.
 */
export async function aGrandparentOfTheRoot(browser: Browser): Promise<string> {
  return (await onTheLine(browser, 2)).name
}

/**
 * A link for somebody that many generations below an ancestor who died long ago, as the app
 * wrote them until one link let the whole family in. `said`: it has the way up (their mother
 * at every step, then what the ancestor is), or else only the distance, and its reader says
 * the rest. And the name the page shows.
 */
export async function linkForADescendant(
  browser: Browser,
  generations: 1 | 2 | 3,
  said = true
): Promise<{ link: string; name: string }> {
  const { id, name, gender, cover } = await onTheLine(browser, 'oldest')
  const through = 'm'.repeat(generations - 1) + (gender === 'male' ? 'f' : 'm')
  const way = said ? `&through=${through}` : generations === 1 ? '' : `&generations=${generations}`
  return { link: `${cover}?ancestor=${encodeURIComponent(id)}${way}`, name }
}
