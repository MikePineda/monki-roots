import type { Locator, Page } from '@playwright/test'
import { FAMILY, TOUR_KEY, VIEWER_KEY } from './family.ts'
import { expect } from './fixtures.ts'

/** How many ancestors the root of the family of the suite has, as the first page says it. */
export const EVERYBODY = '384 personas'

/** What a door or a row of the first page says at its right: `cover.generations`. */
export function told(page: Page, id: string): Locator {
  return page.getByTestId(id).locator('[data-part="value"]')
}

/** The people behind the door of "Mi gente": it changes with whoever looks. */
export function ancestors(page: Page): Locator {
  return told(page, 'cover.ancestors')
}

/** The faces of the album that lead to somebody, from the top left to the foot. */
export function faces(page: Page): Locator {
  return page.getByTestId('cover.album').getByRole('link')
}

/**
 * Opens the first page as the root of the tree, who said "Soy yo" on an earlier visit and
 * answered the offer of the tour then: the tree says who that is.
 */
export async function openAsTheRoot(page: Page): Promise<void> {
  await page.goto(FAMILY.path)
  const href = await faces(page).last().getAttribute('href')
  const root = decodeURIComponent(href!.split('/').at(-1)!)
  await page.evaluate(
    ([viewer, id, tour]) => {
      localStorage.setItem(viewer, id)
      localStorage.setItem(tour, 'over')
    },
    [VIEWER_KEY, root, TOUR_KEY]
  )
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^(Hola|Hello), .+\.$/)
  await expect(faces(page)).toHaveCount(7)
  await expect(page.getByTestId('cover.fact')).toBeVisible()
}
