import { regionOfPlace } from './region_of_place'

describe('regionOfPlace', () => {
  it.each([
    ['MX', null, 'americas'],
    ['GB', 'Port Glimmer', 'british_isles'],
    [null, 'Port Glimmer, Lower Fizz, México', 'americas'],
    [null, 'Villa Serena, ESPAÑA', 'iberia'],
    [null, 'Tarn Hollow, England', 'british_isles'],
    [null, 'Quarzelia, Italia', 'mediterranean'],
    ['XA', 'Zandria, France', 'europe'],
    ['XA', 'Port Glimmer', null],
    [null, 'Mexico Hollow', null],
    // Also a city elsewhere, and a region of another country.
    [null, 'León', null],
    [null, 'Galicia', null],
    [null, 'Spain, Port Glimmer', null],
    [null, 'Port Glimmer, ca', null],
    [null, '', null],
    [null, null, null],
  ])('test_the_region_comes_from_the_country: %s %s', (code, name, region) => {
    expect(regionOfPlace(code, name)).toBe(region)
  })
})
