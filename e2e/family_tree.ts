import { expect, type Page } from '@playwright/test'
import { openMoreOptions } from './navigation.ts'

/** What the family tree does when it is asked, by the end of its test id. */
export type TreeControl = 'zoomIn' | 'zoomOut' | 'whole' | 'toFocus' | 'grow'

/** Closes "Más opciones", which stands in the page of a phone, over nothing. */
export async function closeMoreOptions(page: Page): Promise<void> {
  const pill = page.getByTestId('moreOptions.open')
  if ((await pill.getAttribute('aria-expanded')) === 'true') await pill.click()
  // Until it is said, the next one to open it would find it open.
  await expect(pill).toHaveAttribute('aria-expanded', 'false')
}

/**
 * Presses a control of the family tree, wherever this screen has it: on the drawing (a
 * desktop, and any whole screen) or behind "Más opciones", which it leaves closed.
 */
export async function pressInTree(page: Page, control: TreeControl): Promise<void> {
  const onTheStage = page.getByTestId(`familyTree.${control}`)
  if (await onTheStage.isVisible()) return onTheStage.click()
  await openMoreOptions(page)
  await page.getByTestId(`familyTree.options.${control}`).click()
  await closeMoreOptions(page)
}

/** The drawing or the list of everybody, on a phone. */
export async function lookAt(page: Page, look: 'chart' | 'table'): Promise<void> {
  await openMoreOptions(page)
  await page.getByTestId(`familyTree.view.${look}`).click()
  await closeMoreOptions(page)
}
