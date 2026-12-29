import type { Locator, Page } from '@playwright/test'
import { FAMILY } from './family.ts'
import { expect } from './fixtures.ts'

/**
 * The ways around a tree, in one place: its five destinations, the modes of each, the page
 * about whoever looks, the search and "Más opciones". A journey says where it goes and
 * these say how, on a phone (the bar at the foot, the chip of the top line) and on a
 * desktop (the rail, the right side of the top line). Both are in the page and one of them
 * is not displayed: every helper presses the one that is.
 */
export const DESTINATIONS = {
  home: { path: '', modes: {} },
  people: {
    path: '/mi-gente',
    modes: { fan: '/abanico', familyTree: '/arbol', sky: '/cielo', list: '/lista' },
  },
  places: {
    path: '/lugares',
    modes: { map: '/mapa', journey: '/viaje', countries: '/paises' },
  },
  time: {
    path: '/tiempo',
    modes: { thread: '/la-linea', lineEnds: '/donde-se-corta', timeline: '/quien-vivia' },
  },
  surnames: {
    path: '/apellidos',
    modes: {
      yours: '',
      reach: '/hasta-donde-llegan',
      common: '/mas-comunes',
      generations: '/por-generacion',
    },
  },
} as const

/** From this width on the rail and the wide top line are shown (`desktop:` in the tokens). */
export const DESKTOP_FROM = 1024

export type Destination = keyof typeof DESTINATIONS
export type Mode<D extends Destination> = keyof (typeof DESTINATIONS)[D]['modes'] & string

/** The address of a destination, or of one of its modes, in the family of the suite. */
export function addressOf<D extends Destination>(destination: D, mode?: Mode<D>): string {
  const { path, modes } = DESTINATIONS[destination]
  const tab = mode === undefined ? '' : (modes as Record<string, string>)[mode]
  return `${FAMILY.path}${path}${tab}`
}

/** Whichever of the two is displayed: the one of a phone or the one of a desktop. */
function shown(page: Page, phone: string, desktop: string): Locator {
  return page.locator(`[data-testid="${phone}"]:visible, [data-testid="${desktop}"]:visible`)
}

/** A destination in the navigation on screen: the bar of a phone or the rail of a desktop. */
export function destination(page: Page, name: Destination): Locator {
  return shown(page, `nav.${name}`, `rail.${name}`)
}

/** A tab of the page on screen. */
export function modeTab(page: Page, mode: string): Locator {
  return page.getByTestId(`modes.${mode}`)
}

/**
 * Goes to a destination by the navigation, and to one of its modes by the tabs of its
 * page, as somebody would: the address is that of the page when this returns.
 */
export async function goTo<D extends Destination>(
  page: Page,
  name: D,
  mode?: Mode<D>
): Promise<void> {
  await destination(page, name).click()
  await expect(destination(page, name)).toHaveAttribute('aria-current', 'page')
  if (mode === undefined) return
  await modeTab(page, mode).click()
  await expect(modeTab(page, mode)).toHaveAttribute('aria-selected', 'true')
  await expect(page).toHaveURL(
    (url) =>
      url.pathname === addressOf(name, mode) || url.pathname.startsWith(`${addressOf(name, mode)}/`)
  )
}

/** Who looks, as the top line says it at this width: the chip of a phone, the side of a desktop. */
export function whoLooks(page: Page): Locator {
  return shown(page, 'topLine.you', 'topLine.who')
}

/**
 * Who looks, in whole words. A desktop says them in the top line of every page. The chip of
 * a phone has room for one word, and the page about whoever looks says the rest: this reads
 * it there and comes back to the page the journey was on.
 */
export async function expectWhoLooks(page: Page, ...words: string[]): Promise<void> {
  if ((page.viewportSize()?.width ?? 0) >= DESKTOP_FROM) {
    for (const word of words) await expect(page.getByTestId('topLine.who')).toContainText(word)
    return
  }
  await openYou(page)
  for (const word of words) await expect(page.getByTestId('you.who')).toContainText(word)
  await page.goBack()
  await expect(page.getByTestId('you.who')).toHaveCount(0)
}

/** The strip of a phone and the pill of a desktop, while the tree is seen as somebody else. */
export function wayBackToYourself(page: Page): Locator {
  return shown(page, 'topLine.back', 'topLine.act')
}

/** "Tú y este árbol", by the top line. */
export async function openYou(page: Page): Promise<void> {
  await shown(page, 'topLine.you', 'topLine.settings').click()
  await expect(page.getByTestId('you.close')).toBeVisible()
}

/** "Cerrar este árbol": on the page about whoever looks, among the advanced things. */
export async function closeTheTree(page: Page): Promise<void> {
  await openYou(page)
  await page.getByTestId('you.close').click()
}

/**
 * The page that searches, by the search of the top line: a link on a phone; on a desktop a
 * field with its answers under it, and Enter for all of them.
 */
export async function openSearch(page: Page): Promise<void> {
  await page.getByTestId('topLine.search').click()
  if ((page.viewportSize()?.width ?? 0) >= DESKTOP_FROM) await page.keyboard.press('Enter')
  await expect(page.getByTestId('search.field')).toBeVisible()
}

/** Every fact of the tree: from the first page, under the fact of the day. */
export async function openFacts(page: Page): Promise<void> {
  await goTo(page, 'home')
  await page.getByTestId('cover.allFacts').click()
}

/** "Más opciones" of the page on screen, open: what it holds is in the page only then. */
export async function openMoreOptions(page: Page): Promise<void> {
  const pill = page.getByTestId('moreOptions.open')
  await expect(pill).toBeVisible()
  if ((await pill.getAttribute('aria-expanded')) !== 'true') await pill.click()
  await expect(pill).toHaveAttribute('aria-expanded', 'true')
}

/**
 * The "Compartir" of a page: in its "Más opciones". `row` is the test id of the row
 * (`thread.share`); the button inside it opens the card.
 */
export async function shareAction(page: Page, row: string): Promise<Locator> {
  await openMoreOptions(page)
  return page.getByTestId(row).getByRole('button')
}

/**
 * One of the four branches of a page (`thread.grandparent`, `timeline.grandparent`). A
 * phone shows the chosen one alone, as a pill that opens the four; a desktop shows them all.
 */
export async function branch(page: Page, picker: string, value: string): Promise<Locator> {
  const option = page.getByTestId(`${picker}.${value}`)
  const pill = page.getByTestId(`${picker}.open`)
  if (!(await option.isVisible()) && (await pill.isVisible())) await pill.click()
  await expect(option).toBeVisible()
  return option
}
