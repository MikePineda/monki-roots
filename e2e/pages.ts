import type { Page } from '@playwright/test'
import { expect } from './fixtures.ts'

/** Every main page of a tree, by the end of its address, and what says that it is ready. */
export const MAIN_PAGES = [
  { path: '', ready: 'cover.fact' },
  { path: '/hilo', ready: 'thread.person' },
  { path: '/abanico', ready: 'fan.chart' },
  { path: '/abanico?look=table', ready: 'fan.table' },
  { path: '/datos', ready: 'facts.card' },
  { path: '/donde-se-corta', ready: 'lineEnds.ends' },
  { path: '/linea-del-tiempo', ready: 'timeline.count' },
  { path: '/mapa', ready: 'map.world' },
  { path: '/apellidos', ready: 'surnames.ranked' },
  { path: '/carta-celeste', ready: 'sky.stars' },
  { path: '/carta-celeste?look=table&open=1', ready: 'sky.row' },
  { path: '/arbol', ready: 'familyTree.chart' },
  { path: '/arbol?look=table', ready: 'familyTree.table' },
  { path: '/buscar', ready: 'search.surname' },
  { path: '/viaje?step=4&country=MX', ready: 'journey.person' },
  { path: '/viaje?look=table', ready: 'journey.table' },
  { path: '/quien-soy', ready: 'who.person' },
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
  await page.goto(`${tree}/hilo`)
  await page.getByTestId('thread.person').last().getByRole('link').click()
  await expect(page.getByTestId('person.family')).toBeVisible()
  await look('/persona')
}
