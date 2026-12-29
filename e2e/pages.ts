import type { Page } from '@playwright/test'
import { expect } from './fixtures.ts'

/** Every main page of a tree, by the end of its address, and what says that it is ready. */
export const MAIN_PAGES = [
  { path: '', ready: 'cover.fact' },
  { path: '/tiempo/la-linea', ready: 'thread.person' },
  { path: '/mi-gente/abanico', ready: 'fan.chart' },
  { path: '/mi-gente/abanico?look=table', ready: 'fan.table' },
  { path: '/mi-gente/lista', ready: 'fan.table' },
  { path: '/datos', ready: 'facts.card' },
  { path: '/tiempo/donde-se-corta', ready: 'lineEnds.ends' },
  { path: '/tiempo/quien-vivia', ready: 'timeline.count' },
  { path: '/lugares/mapa', ready: 'map.world' },
  { path: '/lugares/paises', ready: 'map.table' },
  { path: '/apellidos', ready: 'surnames.inOrder' },
  { path: '/apellidos/hasta-donde-llegan', ready: 'surnames.thread' },
  { path: '/apellidos/mas-comunes', ready: 'surnames.ranked' },
  { path: '/apellidos/por-generacion', ready: 'surnames.generations' },
  { path: '/mi-gente/cielo', ready: 'sky.stars' },
  { path: '/mi-gente/cielo?look=table&open=1', ready: 'sky.row' },
  { path: '/mi-gente/arbol', ready: 'familyTree.chart' },
  { path: '/mi-gente/arbol?look=table', ready: 'familyTree.table' },
  { path: '/buscar', ready: 'search.surname' },
  { path: '/lugares/viaje?step=4&country=MX', ready: 'journey.person' },
  { path: '/lugares/viaje?look=table', ready: 'journey.table' },
  { path: '/quien-soy', ready: 'who.person' },
  { path: '/tu', ready: 'you.close' },
  { path: '/tu/invitaciones', ready: 'invitations.empty' },
  { path: '/tu/buzon?list=notes', ready: 'inbox.empty' },
] as const

/** Opens every main page, then the page of the last person of the thread. */
export async function openEveryPage(
  page: Page,
  tree: string,
  look: (name: string) => Promise<void> = async () => undefined
) {
  for (const { path, ready } of MAIN_PAGES) {
    await page.goto(tree + path)
    await expect(page.getByTestId(ready).first(), path).toBeVisible()
    await look(path)
  }
  await page.goto(`${tree}/tiempo/la-linea`)
  await page.getByTestId('thread.person').last().getByRole('link').click()
  await expect(page.getByTestId('person.family')).toBeVisible()
  await look('/persona')
}
