import {
  DEFAULT_TREE_GENERATIONS,
  familyTreeQuery,
  readFamilyTreeAddress,
} from './family_tree_address'

const DEFAULTS = { focus: null, gen: DEFAULT_TREE_GENERATIONS, look: 'chart', open: [] }

describe('the address of the family tree', () => {
  it('test_what_is_chosen_comes_back_from_its_own_query', () => {
    const choice = { focus: 'P-7', gen: 10, look: 'table', open: ['1c', '2f'] } as const

    expect(familyTreeQuery({ ...choice, open: [...choice.open] })).toEqual({
      ...{ focus: 'P-7', gen: '10', look: 'table', open: '1c.2f' },
    })
    expect(
      readFamilyTreeAddress({ focus: 'P-7', gen: '10', look: 'table', open: '1c.2f' })
    ).toEqual(choice)
  })

  it('test_a_default_is_left_out', () => {
    expect(familyTreeQuery(readFamilyTreeAddress({}))).toEqual({
      ...{ focus: null, gen: null, look: null, open: null },
    })
  })

  it.each([
    { focus: '', gen: '2', look: 'chart', open: '' },
    { focus: ['a'], gen: '13', look: 'constructor', open: '0.x.-1' },
    { focus: 'x'.repeat(1001), gen: '1.5', look: 7, open: ['1c'] },
    { gen: '012' },
  ])('test_what_makes_no_sense_is_the_default: %o', (query) => {
    expect(readFamilyTreeAddress(query)).toEqual(DEFAULTS)
  })

  it('test_an_address_opens_only_so_many_branches', () => {
    const open = Array.from({ length: 40 }, (_, at) => (at + 16).toString(16)).join('.')

    expect(readFamilyTreeAddress({ open: `${open}.10` }).open).toHaveLength(12)
  })
})
