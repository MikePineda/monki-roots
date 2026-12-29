import type { Browser, Locator, Page } from '@playwright/test'
import { openAsTheRoot } from './cover.ts'
import { entryFamily, TOUR_KEY } from './family.ts'
import { comeInAtItsAddress, expectNoLink, keeperOf, typeName } from './first_visit.ts'
import { expect } from './fixtures.ts'

/** The titles of the five steps, for somebody of the tree on a phone. */
export const STEPS = [
  'El álbum de tu familia',
  'Cinco lugares para mirar',
  'Toca a una persona',
  'Busca a alguien',
  'Tú y este árbol',
]

export const card = (page: Page): Locator => page.getByTestId('tour.card')
const lit = (page: Page): Locator => page.locator('[data-part="lit"]')

/** The first page as somebody of the tree who was never offered the tour. */
export async function openBeforeTheTour(page: Page): Promise<void> {
  await openAsTheRoot(page)
  await page.evaluate((key) => localStorage.removeItem(key), TOUR_KEY)
  await page.reload()
  await expect(page.getByTestId('tour.offer')).toBeVisible()
}

/** That a step is on screen, says its place, and has the focus on its title. */
export async function expectStep(page: Page, at: number): Promise<void> {
  const title = page.getByTestId('tour').getByRole('heading', { level: 2 })
  const isDesktop = (page.viewportSize()?.width ?? 0) >= 1024
  await expect(title).toHaveText(isDesktop && at === 2 ? 'Elige a una persona' : STEPS[at])
  await expect(title).toBeFocused()
  await expect(card(page)).toContainText(`Paso ${at + 1} de 5`)
}

/**
 * The piece of the page that is lit, with the card beside it: neither is over the other, both
 * are in the window, and the hole is over something of that name in the page.
 */
export async function expectLitBeside(page: Page, piece: string): Promise<void> {
  await expect(async () => {
    const { hole, words, target, width, height } = await page.evaluate((name) => {
      const boxOf = (element: Element | null | undefined) => {
        const box = element?.getBoundingClientRect()
        return box && { x: box.x, y: box.y, right: box.right, bottom: box.bottom }
      }
      const shown = [...document.querySelectorAll(`[data-tour="${name}"]`)].find((one) =>
        one.checkVisibility()
      )
      return {
        hole: boxOf(document.querySelector('[data-part="lit"]')),
        words: boxOf(document.querySelector('[data-testid="tour.card"]')),
        target: boxOf(shown),
        ...{ width: innerWidth, height: innerHeight },
      }
    }, piece)
    expect(hole, `${piece} is lit`).toBeDefined()
    const [a, b, t] = [hole!, words!, target!]
    const apart = a.right <= b.x || b.right <= a.x || a.bottom <= b.y || b.bottom <= a.y
    expect(apart, `the card is not over ${piece}`).toBe(true)
    const air = piece === 'drawing' || piece === 'panel' ? 6.5 : 0.5
    // The hole is moving for a moment, and then inside its piece, or as near as its ring lets it.
    expect(a.x).toBeGreaterThanOrEqual(t.x - air)
    expect(a.y).toBeGreaterThanOrEqual(t.y - air)
    expect(a.right).toBeLessThanOrEqual(t.right + air)
    expect(a.bottom).toBeLessThanOrEqual(t.bottom + air)
    for (const box of [a, b]) {
      expect(box.x).toBeGreaterThanOrEqual(0)
      expect(box.y).toBeGreaterThanOrEqual(0)
      expect(box.right).toBeLessThanOrEqual(width)
      expect(box.bottom).toBeLessThanOrEqual(height)
    }
  }).toPass({ timeout: 15_000 })
  await expect(lit(page)).toHaveCount(1)
}

/** From the address that somebody was sent to the result, as the child of a couple of the tree. */
export async function answerFromALink(page: Page, address: string): Promise<void> {
  await comeInAtItsAddress(page, address, 'both')
  await typeName(page, 'Pim Tarnáblix Quándrel')
  await page.getByTestId('entry.name.parents').first().click()
  await page.getByTestId('entry.confirm.yes').click()
  await expect(page.getByTestId('entry.result.tour')).toHaveText('Ver el recorrido (1 minuto)')
  await expect(page.getByTestId('entry.result.enter')).toHaveText('Entrar sin recorrido')
}

/**
 * The whole way of a relative: the shared address, the answers, the result, the tour and
 * Inicio, where nothing is offered again and "back" does not lead to the questions.
 */
export async function goTheWholeWay(
  page: Page,
  browser: Browser,
  project: string,
  pieces: string[]
): Promise<void> {
  const home = new RegExp(`${entryFamily(project).path}$`)
  const keeper = await keeperOf(browser, project)
  const { address } = await keeper.link()
  await answerFromALink(page, address)
  await page.getByTestId('entry.result.tour').click()
  for (const [at, piece] of pieces.entries()) {
    await expectStep(page, at)
    await expectLitBeside(page, piece)
    await expect(card(page)).not.toContainText(/frase|contraseña|clave|buzón|avisos?/i)
    await page.getByTestId('tour.next').click()
  }

  await expect(page.getByTestId('tour')).toBeHidden()
  await expect(page).toHaveURL(home)
  await expect(page.getByTestId('cover.fact')).toBeVisible()
  await expect(page.getByTestId('tour.offer')).toHaveCount(0)
  await expectNoLink(page, address)
  await page.reload()
  await expect(page.getByTestId('cover.fact')).toBeVisible()
  await expect(page.getByTestId('tour.offer')).toHaveCount(0)
  await keeper.close()
}
