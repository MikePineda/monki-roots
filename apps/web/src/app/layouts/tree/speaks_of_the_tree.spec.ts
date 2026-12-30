import { TestBed } from '@angular/core/testing'
import { Router } from '@angular/router'
import en from '../../../../public/i18n/en.json'
import es from '../../../../public/i18n/es.json'
import { visitedServer } from '../../../testing/entry-visit'
import { fakeVisitor } from '../../../testing/fake-tree-server'
import { leaveInside, visitApp } from '../../../testing/inviting-visit'
import { settledTree } from '../../../testing/settled-tree'
import { spokenText } from '../../../testing/spoken-text'
import { rememberBeside, rememberViewer } from '../../../testing/who-is-asked'

/** Words that tell whoever reads that the family of somebody else is theirs. */
const AS_THEIRS = {
  es: /(?<!\p{L})(?:tú|tus?|ti|contigo|eres|llegas|naciste|conoces|mis?|yo)(?!\p{L})/iu,
  en: /(?<!\p{L})(?:you|your|yours|my|me)(?!\p{L})/iu,
}
/** The names of two pages, which are the same for everybody. */
const NAMES_OF_PAGES = /Tú y (este árbol|ajustes)|Mi gente/g

const PAGES = [
  ...['', '/datos', '/buscar', '/persona/aunt', '/persona/mumsDad', '/persona/uncle'],
  ...['/mi-gente/abanico', '/mi-gente/arbol', '/mi-gente/cielo', '/mi-gente/lista'],
  ...['/lugares/mapa', '/lugares/viaje', '/lugares/paises'],
  ...['/tiempo', '/tiempo/donde-se-corta', '/tiempo/quien-vivia'],
  ...['/apellidos', '/apellidos/hasta-donde-llegan', '/apellidos/mas-comunes'],
  '/apellidos/por-generacion',
]

describe('somebody who is something else to the family', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
  })
  afterEach(leaveInside)

  const guest = () => {
    const server = visitedServer()
    server.unlocked = true
    server.ownVisitor = fakeVisitor({
      identity: { kind: 'other', personId: 'aunt', note: 'Ahijado de la familia' },
    })
    return server
  }
  /** Everything a page says, aloud or not. */
  const saidOn = async (page: string) => {
    const visit = await visitApp(`/t/glim${page}`, guest())
    await visit.appears('topLine')
    await settledTree(visit.harness.fixture)
    const main = visit.host.querySelector('main')!
    const labels = [...main.querySelectorAll('[aria-label]')].map((one) =>
      one.getAttribute('aria-label')
    )
    return { ...visit, main, said: [main.textContent, ...labels].join('\n') }
  }

  it.each(PAGES)('test_no_page_takes_them_for_the_person_they_named: %s', async (page) => {
    rememberBeside('aunt')
    const { said } = await saidOn(page)

    expect(said.trim().length).toBeGreaterThan(40)
    expect(said.replace(NAMES_OF_PAGES, '').match(AS_THEIRS.es)?.[0]).toBeUndefined()
  })

  it('test_the_same_walk_finds_the_words_for_somebody_of_the_family', async () => {
    rememberViewer('aunt')
    const { said } = await saidOn('/mi-gente/abanico')

    expect(said).toMatch(AS_THEIRS.es)
  })

  it('test_the_first_page_greets_nobody_by_the_name_of_another', async () => {
    rememberBeside('aunt')
    const { host, says } = await saidOn('')

    await says('topLine.who', /El árbol se dibuja desde Ombria Lucía Ñandrél Vexlantis/)
    expect(host.textContent).not.toMatch(/Hola|Tú eres/)
    expect(host.querySelector('rt-album')!.textContent).toContain('Ombria')
  })

  it('test_the_thread_begins_with_a_number_that_fits_its_circle_and_with_their_name', async () => {
    rememberBeside('dad')
    const { all } = await saidOn('/tiempo')

    expect(all('thread.person')[0].textContent).toMatch(/^\s*0/)
    expect(spokenText(all('thread.person')[0])).toContain('Krellan')
  })

  it('test_the_page_of_that_person_says_that_the_tree_is_drawn_from_there', async () => {
    rememberBeside('aunt')
    const { main } = await saidOn('/persona/aunt')

    expect(spokenText(main)).toContain('El árbol se dibuja desde aquí.')
  })

  it('test_correcting_the_answer_to_somebody_of_the_tree_speaks_to_them_again', async () => {
    rememberBeside('aunt')
    const { press, says, appears, find } = await saidOn('/tu')
    await says('you.who', /Ombria Lucía[^]*No sales en el árbol/)
    find('you.who')!.querySelector('button')!.click()
    await press('entry.side.maternal')
    const field = (await appears('entry.name.field')).querySelector('input')!
    field.value = 'Ombria Lucía Ñandrél Vexlantis'
    field.dispatchEvent(new Event('input'))
    await press('entry.name.candidate')
    await press('entry.confirm.yes')
    await press('entry.result.enter')

    await says('topLine.who', /Tú eres Ombria/)
    await TestBed.inject(Router).navigateByUrl('/t/glim/persona/aunt')
    await vi.waitFor(() =>
      expect(document.body.textContent + '').toMatch(/Eres tú\. El árbol se dibuja desde aquí/)
    )
  })
})

describe('the texts that speak of the tree', () => {
  const texts = (node: object, path = ''): [string, string][] =>
    Object.entries(node).flatMap(([key, value]: [string, string | object]) =>
      typeof value === 'string'
        ? [[path + key, value] as [string, string]]
        : texts(value, `${path}${key}.`)
    )
  const blanks = (text: string) => (text.match(/\{\{\w+\}\}/g) ?? []).sort()

  it.each(['es', 'en'] as const)('test_a_twin_says_the_same_and_to_nobody: %s', (language) => {
    const { ofTree, ...rest } = { es, en }[language]
    const own = new Map(texts(rest))
    for (const [key, text] of texts(ofTree)) {
      expect(own.has(key), key).toBe(true)
      expect(text, key).not.toMatch(AS_THEIRS[language])
      expect(blanks(text), key).toEqual(blanks(own.get(key)!))
    }
  })
})
