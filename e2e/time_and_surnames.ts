import type { Page } from '@playwright/test'
import { cutWords } from './accessibility.ts'
import { FAMILY } from './family.ts'

/** The modes of Tiempo and of Apellidos, and what has to be on each before it is looked at. */
export const TIME_AND_SURNAMES = [
  { path: `${FAMILY.path}/tiempo/la-linea`, ready: 'thread.person' },
  { path: `${FAMILY.path}/tiempo/donde-se-corta`, ready: 'lineEnds.ends' },
  { path: `${FAMILY.path}/tiempo/quien-vivia`, ready: 'timeline.alive' },
  { path: `${FAMILY.path}/apellidos`, ready: 'surnames.inOrder' },
  { path: `${FAMILY.path}/apellidos/hasta-donde-llegan`, ready: 'surnames.thread' },
  { path: `${FAMILY.path}/apellidos/mas-comunes`, ready: 'surnames.ranked' },
  { path: `${FAMILY.path}/apellidos/por-generacion`, ready: 'surnames.generations' },
] as const

/** The words of the page that two lines share. "Great-grandfather" and "1902–1962" may end a line at their dash. */
export async function splitWords(page: Page): Promise<string[]> {
  const cut = await cutWords(page.locator('[data-region="content"]'))
  return cut.filter((word) => !/[-–]/.test(word))
}
