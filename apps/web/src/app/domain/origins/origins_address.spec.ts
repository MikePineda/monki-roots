import { originsQuery, readOriginsAddress, type OriginsChoice } from './origins_address'

const DEFAULTS: OriginsChoice = {
  ...{ century: null, country: null, pages: 1, layer: 'births', look: 'chart', wholeList: false },
}

describe('the address of the map', () => {
  it('test_the_defaults_stay_out_of_the_address', () => {
    expect(readOriginsAddress({})).toEqual(DEFAULTS)
    expect(Object.values(originsQuery(DEFAULTS))).toEqual([null, null, null, null, null, null])
  })

  it('test_a_choice_is_written_as_numbers_and_codes_and_read_back', () => {
    const choice: OriginsChoice = {
      ...{ century: -2, country: 'FR', pages: 3, layer: 'moves', look: 'table', wholeList: true },
    }

    expect(originsQuery(choice)).toEqual({
      ...{ century: '-2', country: 'FR', pages: '3', layer: 'moves', look: 'table', all: '1' },
    })
    expect(readOriginsAddress(originsQuery(choice))).toEqual(choice)
  })

  it.each(['0', '-0', '110', '1e1', 'constructor', 'fr', 'FRA', '', ['11'], null])(
    'test_what_makes_no_sense_is_the_default: %s',
    (value) => {
      const query = Object.fromEntries(
        ['century', 'country', 'layer', 'look', 'all'].map((name) => [name, value])
      )
      expect(readOriginsAddress(query)).toEqual(DEFAULTS)
    }
  )
})
