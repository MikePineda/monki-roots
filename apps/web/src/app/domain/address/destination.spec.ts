import { DESTINATIONS, destination, destinationPath, modePath } from './destination'

describe('the five destinations', () => {
  it('test_the_destinations_come_in_the_order_of_the_navigation', () => {
    expect(DESTINATIONS).toEqual(['home', 'people', 'places', 'time', 'surnames'])
  })

  it('test_each_mode_lives_under_its_destination', () => {
    for (const id of DESTINATIONS) {
      const { path, modes } = destination(id)
      for (const mode of modes) {
        // Your own surnames are at the address of the destination, as before it had tabs.
        const isHome = `${id}.${mode.id}` === 'surnames.yours' && mode.path === path
        expect(isHome || mode.path.startsWith(`${path}/`), `${id}.${mode.id}`).toBe(true)
      }
    }
  })

  it.each([
    ['home', ''],
    ['people', 'mi-gente/abanico'],
    ['places', 'lugares/mapa'],
    ['time', 'tiempo/la-linea'],
    ['surnames', 'apellidos'],
  ] as const)('test_%s_opens_at_its_first_mode_or_at_itself: %j', (id, path) => {
    expect(destinationPath(id)).toBe(path)
  })

  it('test_the_modes_of_each_destination_are_its_tabs_in_order', () => {
    const modes = (id: (typeof DESTINATIONS)[number]) => destination(id).modes.map((one) => one.id)

    expect(modes('people')).toEqual(['fan', 'familyTree', 'sky', 'list'])
    expect(modes('places')).toEqual(['map', 'journey', 'countries'])
    expect(modes('time')).toEqual(['thread', 'lineEnds', 'timeline'])
    expect(modes('surnames')).toEqual(['yours', 'reach', 'common', 'generations'])
    expect(modes('home')).toEqual([])
  })

  it('test_a_mode_has_an_address_only_under_its_own_destination', () => {
    expect(modePath('time', 'timeline')).toBe('tiempo/quien-vivia')
    expect(modePath('people', 'timeline')).toBeNull()
  })

  it('test_no_two_pages_share_an_address', () => {
    const paths = DESTINATIONS.flatMap((id) => {
      const { path, modes } = destination(id)
      return modes.length > 0 ? modes.map((mode) => mode.path) : [path]
    })

    expect(new Set(paths).size).toBe(paths.length)
  })
})
