import { confirmedName } from './confirmed_name'
import { SAME_NAME, SECOND_UNSAID, type ParentSurnames } from './name_closeness'
import { nameWords } from './name_words'
import type { PersonNames } from './person_names'

const names = (given: string, first: string, second = '', isWhole = false): PersonNames => ({
  ...{ given: nameWords(given), first: nameWords(first), second: nameWords(second) },
  isWhole,
})
const nobody: ParentSurnames = { father: null, mother: null }
const read = (typed: string, of: PersonNames, parents = nobody) =>
  confirmedName(nameWords(typed), of, () => parents)
const carla = names('Carla', 'Wexby', 'Krell')

describe('a typed name that the tree confirms, name and surname', () => {
  it('test_it_says_which_surnames_were_typed', () => {
    expect(read('Carla Wexby Krell', carla)).toEqual({
      ...{ closeness: SAME_NAME, isWhole: true, first: 'wexby', second: 'krell' },
    })
    expect(read('Carla de la Wexby', carla)).toEqual({
      ...{ closeness: SECOND_UNSAID, isWhole: false, first: 'wexby', second: '' },
    })
    // Of a field that nobody could split, its first word and the rest.
    expect(read('Carla Montes de Oca', names('Carla', 'Montes Oca', '', true))).toEqual({
      ...{ closeness: SAME_NAME, isWhole: true, first: 'montes', second: 'oca' },
    })
  })

  it('test_a_second_surname_that_the_mother_confirms_is_confirmed', () => {
    const single = names('Carla', 'Wexby')

    expect(read('Carla Wexby Krell', single, { father: null, mother: ['krell'] })).toEqual({
      ...{ closeness: SAME_NAME, isWhole: false, first: 'wexby', second: 'krell' },
    })
  })

  it('test_a_word_that_is_only_forgiven_confirms_nothing', () => {
    expect(read('Carla Wexby Krell', names('Carla', 'Wexby'))).toBeNull()
  })

  it('test_a_record_without_a_surname_confirms_nothing', () => {
    expect(read('Carla Wexby', names('Carla', ''))).toBeNull()
    expect(read('Carla Elena', names('Carla Elena', ''))).toBeNull()
    expect(read('Carla Wexby', names('Carla', ''), { father: ['wexby'], mother: null })).toBeNull()
  })

  it('test_the_surnames_the_other_way_round_are_those_of_somebody_else', () => {
    // A daughter of hers and of a man called Krell is called so.
    expect(read('Carla Krell Wexby', carla)).toBeNull()
  })

  it('test_another_name_confirms_nothing', () => {
    expect(read('Petra Wexby Krell', carla)).toBeNull()
    expect(read('Carla Krell', carla)).toBeNull()
  })
})
