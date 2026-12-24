import { birthCenturies } from './birth_centuries'

const born = (year: number | null, living = false) => ({
  birth: year === null ? null : { year, isEstimate: false },
  living,
})

describe('the centuries beside the family tree', () => {
  it('test_births_of_one_century_have_that_one', () => {
    expect(birthCenturies([born(1701), born(1800)])).toEqual({ from: 18, to: 18 })
  })

  it('test_births_of_several_centuries_have_the_first_and_the_last', () => {
    expect(birthCenturies([born(1750), born(1590), born(1650)])).toEqual({ from: 16, to: 18 })
    expect(birthCenturies([born(20), born(-40)])).toEqual({ from: -1, to: 1 })
  })

  it('test_a_birth_that_nobody_recorded_and_somebody_living_date_nothing', () => {
    expect(birthCenturies([born(null), born(1880), born(1990, true)])).toEqual({ from: 19, to: 19 })
    expect(birthCenturies([born(null), born(1990, true)])).toBeNull()
    expect(birthCenturies([])).toBeNull()
  })
})
