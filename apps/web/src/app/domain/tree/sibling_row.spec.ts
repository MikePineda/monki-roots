import type { SiblingView } from './person_sheet'
import { siblingRow } from './sibling_row'

const dated: SiblingView = {
  ...{ id: 'x', name: 'Tavrik Glimworth', gender: 'male', living: false, half: false },
  ...{ year: { year: 1950, isEstimate: false }, birth: { year: 1950, isEstimate: false } },
  ...{
    death: { year: 1990, isEstimate: false },
    birthPlace: { name: 'Port Glimmer', doubtful: false },
  },
  reliability: 'unsourced',
}

describe('siblingRow', () => {
  it('test_the_row_of_a_living_sibling_carries_no_date_nor_place', () => {
    const row = siblingRow({ ...dated, living: true, half: true }, 'es')

    expect(row).toMatchObject({ year: null, birth: null, death: null, birthPlace: null })
    expect(row.name).toBe('Tavrik Glimworth')
    expect(row.remarks.map(({ key }) => key)).toEqual(['person.alive', 'person.halfSibling'])
    expect(JSON.stringify(row)).not.toMatch(/19\d\d|Glimmer/)
  })

  it('test_the_row_of_a_dead_sibling_keeps_everything', () => {
    expect(siblingRow(dated, 'es')).toEqual({ ...dated, remarks: [] })
  })
})
