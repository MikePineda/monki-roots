import type { Browser, Page } from '@playwright/test'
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
 * An invitation as somebody inside the tree makes it: on the page of a living parent of the
 * root, with the button of that page. Its link, and the name the page shows.
 */
export async function inviteAParent(browser: Browser): Promise<{ link: string; name: string }> {
  const inside = await browser.newContext({ storageState: UNLOCKED_STATE })
  try {
    const page = await inside.newPage()
    await page.goto(`${FAMILY.path}/hilo`)
    await page.getByTestId('thread.person').nth(1).getByRole('link').click()
    const name = await page.getByTestId('person.header').getByRole('heading').innerText()
    await page.getByTestId('person.invite').click()
    await expect(page.getByTestId('invite.passphrase')).toBeVisible()
    const link = await page.getByTestId('invite.address').innerText()
    return { link: link.trim(), name: name.trim() }
  } finally {
    await inside.close()
  }
}

/** The id of an ancestor who died long ago, as the address of their page has it. */
export async function anAncestorWhoDied(browser: Browser): Promise<string> {
  const inside = await browser.newContext({ storageState: UNLOCKED_STATE })
  try {
    const page = await inside.newPage()
    await page.goto(`${FAMILY.path}/hilo`)
    await page.getByTestId('thread.person').last().getByRole('link').click()
    await expect(page.getByTestId('person.family')).toBeVisible()
    await expect(page.getByTestId('person.invite')).toHaveCount(0)
    return decodeURIComponent(new URL(page.url()).pathname.split('/').at(-1)!)
  } finally {
    await inside.close()
  }
}

/**
 * A grandparent of the root, by the name the tree shows: the second step up its longest
 * line. Somebody the tree does not have can say they are a grandchild of this person.
 */
export async function aGrandparentOfTheRoot(browser: Browser): Promise<string> {
  const inside = await browser.newContext({ storageState: UNLOCKED_STATE })
  try {
    const page = await inside.newPage()
    await page.goto(`${FAMILY.path}/hilo`)
    await page.getByTestId('thread.person').nth(2).getByRole('link').click()
    await expect(page.getByTestId('person.family')).toBeVisible()
    return (await page.getByTestId('person.header').getByRole('heading').innerText()).trim()
  } finally {
    await inside.close()
  }
}

/**
 * An invitation for a descendant as somebody inside the tree makes it: on the page of an
 * ancestor who died long ago, for somebody that many generations below. Its link, and
 * the name the page shows.
 */
export async function inviteADescendant(
  browser: Browser,
  generations: 1 | 2 | 3
): Promise<{ link: string; name: string }> {
  const inside = await browser.newContext({ storageState: UNLOCKED_STATE })
  try {
    const page = await inside.newPage()
    await page.goto(`${FAMILY.path}/hilo`)
    await page.getByTestId('thread.person').last().getByRole('link').click()
    await expect(page.getByTestId('person.family')).toBeVisible()
    const name = await page.getByTestId('person.header').getByRole('heading').innerText()
    await page.getByTestId('person.inviteDescendant').click()
    await page.getByTestId(`inviteDescendant.who.${generations}`).click()
    await expect(page.getByTestId('invite.passphrase')).toBeVisible()
    const link = await page.getByTestId('invite.address').innerText()
    return { link: link.trim(), name: name.trim() }
  } finally {
    await inside.close()
  }
}
