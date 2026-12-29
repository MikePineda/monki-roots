import { appSources } from '../testing/app-sources'
import { Component } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { Router, provideRouter, type Route } from '@angular/router'
import {
  KIT_CHOSEN_PATH,
  KIT_LAYOUT_PATHS,
  KIT_NAVIGATION_PATH,
  KIT_PATH,
  appRoutes,
} from './app.routes'
import { TreeGate } from './core/tree/tree_gate'
import { DESTINATIONS, destination } from './domain/address/destination'
import { OLD_ADDRESSES } from './domain/address/old_address'

@Component({ template: '' })
class Blank {}

const paths = (devMode: boolean) =>
  appRoutes(devMode).flatMap((route) => route.children?.map((child) => child.path) ?? [])

describe('routes', () => {
  it('test_kit_page_exists_in_development_only', () => {
    expect(paths(true)).toContain(KIT_PATH)
    expect(paths(false)).not.toContain(KIT_PATH)
  })

  it('test_each_layout_primitive_has_its_kit_page_outside_the_shell_in_development_only', () => {
    // A frame needs the whole screen: inside the shell it would be a frame in a frame.
    const outside = (devMode: boolean) => appRoutes(devMode).map((route) => route.path)
    const primitives = appSources()
      .filter(({ path }) =>
        /^shared\/ui\/(?:app-frame|split|columns|first-visit-frame)\//.test(path)
      )
      .flatMap(({ text }) =>
        [...text.matchAll(/selector:\s*'rt-([\w-]+)/g)].map(([, name]) => name)
      )

    expect(primitives.sort()).toEqual(['app-frame', 'columns', 'first-visit-frame', 'split'])
    expect([...KIT_LAYOUT_PATHS].sort()).toEqual(primitives.map((name) => `${KIT_PATH}/${name}`))
    for (const path of KIT_LAYOUT_PATHS) {
      expect(outside(true), path).toContain(path)
      expect(outside(false), path).not.toContain(path)
      expect(paths(true), path).not.toContain(path)
    }
  })

  it('test_an_unknown_path_goes_home', () => {
    expect(appRoutes(false).at(-1)).toEqual({ path: '**', redirectTo: '' })
  })

  it('test_every_page_is_lazy', () => {
    const pages = appRoutes(true)
      .flatMap((route) => [route, ...(route.children ?? [])])
      .filter((route) => route.redirectTo === undefined)

    expect(pages.length).toBeGreaterThan(4)
    for (const page of pages) {
      expect(page.component).toBeUndefined()
      expect(page.loadComponent).toBeDefined()
    }
  })

  it('test_the_navigation_of_the_kit_has_its_page_outside_the_shell_in_development_only', () => {
    const outside = (devMode: boolean) => appRoutes(devMode).map((route) => route.path)

    expect(outside(true)).toContain(KIT_NAVIGATION_PATH)
    expect(outside(false)).not.toContain(KIT_NAVIGATION_PATH)
    expect(paths(true)).not.toContain(KIT_NAVIGATION_PATH)
  })

  it('test_whoever_was_chosen_has_a_page_of_the_kit_outside_the_shell_in_development_only', () => {
    const outside = (devMode: boolean) => appRoutes(devMode).map((route) => route.path)

    expect(outside(true)).toContain(KIT_CHOSEN_PATH)
    expect(outside(false)).not.toContain(KIT_CHOSEN_PATH)
    expect(paths(true)).not.toContain(KIT_CHOSEN_PATH)
  })

  describe('the addresses of a tree', () => {
    /** The real routes with nothing behind them: only where an address ends matters here. */
    const blank = (route: Route): Route => ({
      ...route,
      ...(route.loadComponent ? { loadComponent: undefined, component: Blank } : {}),
      ...(route.children ? { children: route.children.map(blank) } : {}),
    })
    async function landing(address: string): Promise<string> {
      TestBed.resetTestingModule()
      TestBed.configureTestingModule({ providers: [provideRouter(appRoutes(false).map(blank))] })
      const router = TestBed.inject(Router)
      await router.navigateByUrl(`/t/glim${address}`)
      return router.url.replace('/t/glim', '')
    }
    const tree = () => appRoutes(false).find((route) => route.path === 't/:slug')!.children!
    const dataOf = (path: string) =>
      tree().find((route) => route.path === path && route.redirectTo === undefined)?.data

    it.each([
      // Before the five destinations, in Spanish and in English.
      ['/hilo', '/tiempo/la-linea'],
      ['/thread', '/tiempo/la-linea'],
      ['/abanico', '/mi-gente/abanico'],
      ['/abanico/grandpa', '/mi-gente/abanico/grandpa'],
      ['/fan', '/mi-gente/abanico'],
      ['/fan/grandpa', '/mi-gente/abanico/grandpa'],
      ['/arbol', '/mi-gente/arbol'],
      ['/tree', '/mi-gente/arbol'],
      ['/carta-celeste', '/mi-gente/cielo'],
      ['/star-chart', '/mi-gente/cielo'],
      ['/mapa', '/lugares/mapa'],
      ['/map', '/lugares/mapa'],
      ['/viaje', '/lugares/viaje'],
      ['/journey', '/lugares/viaje'],
      ['/donde-se-corta', '/tiempo/donde-se-corta'],
      ['/line-ends', '/tiempo/donde-se-corta'],
      ['/linea-del-tiempo', '/tiempo/quien-vivia'],
      ['/timeline', '/tiempo/quien-vivia'],
      // These stay where they were.
      ['/apellidos', '/apellidos'],
      ['/surnames', '/apellidos'],
      ['/surnames/how-far-back', '/apellidos/hasta-donde-llegan'],
      ['/surnames/most-common', '/apellidos/mas-comunes'],
      ['/surnames/by-generation', '/apellidos/por-generacion'],
      ['/persona/grandpa', '/persona/grandpa'],
      ['/person/grandpa', '/persona/grandpa'],
      ['/buscar', '/buscar'],
      ['/search', '/buscar'],
      ['/datos', '/datos'],
      ['/facts', '/datos'],
      ['/quien-soy', '/quien-soy'],
      ['/who-am-i', '/quien-soy'],
    ])('test_the_old_address_%s_leads_to_%s', async (old, home) => {
      expect(await landing(old)).toBe(home)
    })

    it('test_every_old_address_of_the_list_is_one_of_those_pinned_above', () => {
      expect(OLD_ADDRESSES.map(([old]) => old).sort()).toEqual(
        [
          ...['hilo', 'thread', 'abanico', 'abanico/:personId', 'fan', 'fan/:personId'],
          ...['arbol', 'tree', 'carta-celeste', 'star-chart', 'mapa', 'map', 'viaje', 'journey'],
          ...['donde-se-corta', 'line-ends', 'linea-del-tiempo', 'timeline'],
        ].sort()
      )
    })

    it.each([
      // What an installed app, a shared link, an invitation and a card carry.
      ['/hilo?grandparent=4&line=2', '/tiempo/la-linea?grandparent=4&line=2'],
      ['/thread?grandparent=4', '/tiempo/la-linea?grandparent=4'],
      ['/abanico/grandpa?colour=century', '/mi-gente/abanico/grandpa?colour=century'],
      ['/mapa?century=18&country=MX', '/lugares/mapa?century=18&country=MX'],
      ['/linea-del-tiempo?year=1930', '/tiempo/quien-vivia?year=1930'],
      ['/viaje?step=3&country=ES', '/lugares/viaje?step=3&country=ES'],
      ['/arbol?focus=grandpa', '/mi-gente/arbol?focus=grandpa'],
      ['/donde-se-corta?grandparent=1', '/tiempo/donde-se-corta?grandparent=1'],
      ['/carta-celeste?look=table', '/mi-gente/cielo?look=table'],
      ['?you=dad', '?you=dad'],
      ['/hilo?you=dad', '/tiempo/la-linea?you=dad'],
      [
        '/abanico?ancestor=grandpa&through=mf&partner=grandma',
        '/mi-gente/abanico?ancestor=grandpa&through=mf&partner=grandma',
      ],
      ['/person/grandpa?you=dad', '/persona/grandpa?you=dad'],
    ])('test_the_query_of_%s_goes_with_it_to_%s', async (old, home) => {
      expect(await landing(old)).toBe(home)
    })

    it.each([
      ['/mi-gente', '/mi-gente/abanico'],
      ['/lugares', '/lugares/mapa'],
      ['/tiempo', '/tiempo/la-linea'],
      ['/tiempo?grandparent=2', '/tiempo/la-linea?grandparent=2'],
      ['/my-people', '/mi-gente/abanico'],
      ['/my-people/fan', '/mi-gente/abanico'],
      ['/my-people/fan/grandpa', '/mi-gente/abanico/grandpa'],
      ['/my-people/tree', '/mi-gente/arbol'],
      ['/my-people/sky', '/mi-gente/cielo'],
      ['/my-people/list', '/mi-gente/lista'],
      ['/places', '/lugares/mapa'],
      ['/places/map', '/lugares/mapa'],
      ['/places/journey', '/lugares/viaje'],
      ['/places/countries', '/lugares/paises'],
      ['/time', '/tiempo/la-linea'],
      ['/time/the-line', '/tiempo/la-linea'],
      ['/time/line-ends', '/tiempo/donde-se-corta'],
      ['/time/who-lived', '/tiempo/quien-vivia'],
      ['/you', '/tu'],
      ['/you/invitations', '/tu/invitaciones'],
    ])('test_a_destination_or_an_english_word_%s_leads_to_%s', async (address, home) => {
      expect(await landing(address)).toBe(home)
    })

    it('test_every_mode_of_every_destination_is_a_page_that_says_where_it_belongs', () => {
      for (const id of DESTINATIONS) {
        const { path, modes } = destination(id)
        for (const mode of modes.filter((one) => one.id !== 'fan')) {
          expect(dataOf(mode.path), mode.path).toMatchObject({ destination: id, mode: mode.id })
        }
        if (modes.length === 0) expect(dataOf(path), path).toMatchObject({ destination: id })
      }
      // The fan is found by its matcher: its centre may follow.
      expect(tree().find((route) => route.matcher !== undefined)?.data).toMatchObject({
        destination: 'people',
        mode: 'fan',
      })
    })

    it('test_a_page_reached_from_another_belongs_to_no_destination', async () => {
      for (const path of ['persona/:personId', 'buscar', 'datos', 'quien-soy', 'tu']) {
        expect(dataOf(path)?.['destination'], path).toBeUndefined()
        expect(dataOf(path)?.['view'], path).toBeDefined()
      }
    })

    it('test_the_list_and_the_countries_are_the_tables_of_the_fan_and_of_the_map', () => {
      expect(dataOf('mi-gente/lista')).toMatchObject({ look: 'table', lookIsSet: true })
      expect(dataOf('lugares/paises')).toMatchObject({ look: 'table', lookIsSet: true })
    })

    it('test_no_address_is_claimed_twice', () => {
      const claimed = tree().flatMap((route) => (route.path === undefined ? [] : [route.path]))

      expect(new Set(claimed).size).toBe(claimed.length)
    })

    it('test_an_address_nobody_knows_inside_a_tree_goes_home', async () => {
      TestBed.resetTestingModule()
      TestBed.configureTestingModule({ providers: [provideRouter(appRoutes(false).map(blank))] })
      const router = TestBed.inject(Router)
      await router.navigateByUrl('/t/glim/nada')

      expect(router.url).toBe('/')
    })

    describe('the inbox', () => {
      const INBOX = ['/tu/buzon', '/you/inbox', '/tu/buzon?list=notes']
      const arrive = async (address: string, keepsTree: boolean) => {
        const keeps = vi.fn<(slug: string) => Promise<boolean>>().mockResolvedValue(keepsTree)
        TestBed.resetTestingModule()
        TestBed.configureTestingModule({
          providers: [
            provideRouter(appRoutes(false).map(blank)),
            { provide: TreeGate, useValue: { keeps } },
          ],
        })
        const router = TestBed.inject(Router)
        await router.navigateByUrl(`/t/glim${address}`)
        expect(keeps.mock.calls.every(([slug]) => slug === 'glim')).toBe(true)
        return router.url
      }

      it.each(INBOX)('test_its_keeper_finds_it_at_%s', async (address) => {
        expect(await arrive(address, true)).toContain('/t/glim/tu/buzon')
      })

      it.each(INBOX)('test_for_a_guest_%s_is_an_address_nobody_knows', async (address) => {
        const query = address.split('?')[1]
        const unknown = query === undefined ? '/tu/nada' : `/tu/nada?${query}`
        const home = await arrive(address, false)

        expect(home).toBe(await arrive(unknown, false))
        expect(home.split('?')[0]).toBe('/')
      })
    })
  })
})
