import { nineInTenBirths } from './first_view'

const countries = (counts: Record<string, number>) =>
  Object.entries(counts).map(([countryCode, certain]) => ({
    ...{ countryCode, certain, approximate: 0 },
  }))

describe('the first view of the map', () => {
  it('test_the_first_view_has_the_largest_countries_with_nine_in_ten_births', () => {
    const skewed = countries({ FR: 700, DE: 150, ES: 40, GB: 20, US: 20, MX: 40, AU: 30 })

    expect(nineInTenBirths(skewed)).toEqual(['FR', 'DE', 'ES', 'MX'])
    expect(nineInTenBirths(countries({ FR: 9, DE: 1 }))).toEqual(['FR'])
    expect(nineInTenBirths(countries({ FR: 89, DE: 11 }))).toEqual(['FR', 'DE'])
  })

  it('test_an_approximate_birth_counts_too_and_nobody_is_no_country', () => {
    const guess = { countryCode: 'IT', certain: 0, approximate: 5 }

    expect(nineInTenBirths([...countries({ FR: 5 }), guess])).toEqual(['FR', 'IT'])
    expect(nineInTenBirths([])).toEqual([])
  })
})
