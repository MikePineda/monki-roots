import { lineEndsQuery, readLineEndsAddress } from './line_ends_address'

describe('the address of the line ends', () => {
  it('test_a_list_begins_with_its_preview_which_stays_out_of_the_address', () => {
    const choice = readLineEndsAddress({})

    expect(choice).toEqual({ grandparent: null, pages: { ends: 0, halfOpen: 0 } })
    expect(lineEndsQuery(choice)).toEqual({ grandparent: null, ends: null, half: null })
  })

  it('test_a_choice_survives_the_round_trip', () => {
    const query = { grandparent: '2', ends: '3', half: '2' }

    expect(readLineEndsAddress(query)).toEqual({
      ...{ grandparent: 'fathersMother', pages: { ends: 3, halfOpen: 2 } },
    })
    expect(lineEndsQuery(readLineEndsAddress(query))).toEqual(query)
  })

  it.each(['0', '-1', '2.5', '1000', 'dos', '', ['2'], null])(
    'test_what_cannot_be_read_is_the_default: %s',
    (value) => {
      expect(readLineEndsAddress({ ends: value, half: value })).toEqual(readLineEndsAddress({}))
      expect(readLineEndsAddress({ grandparent: '5' }).grandparent).toBeNull()
    }
  )
})
