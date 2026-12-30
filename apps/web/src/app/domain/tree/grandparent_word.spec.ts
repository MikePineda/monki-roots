import { GRANDPARENTS } from './grandparent_slot'
import { grandparentWord } from './grandparent_word'

describe('the word for a grandparent', () => {
  it('test_the_word_follows_the_gender_and_the_side_stays', () => {
    expect(GRANDPARENTS.map((branch) => grandparentWord(branch, 'female'))).toEqual([
      ...['fathersMother', 'fathersMother', 'mothersMother', 'mothersMother'],
    ])
    expect(GRANDPARENTS.map((branch) => grandparentWord(branch, 'male'))).toEqual([
      ...['fathersFather', 'fathersFather', 'mothersFather', 'mothersFather'],
    ])
  })

  it('test_a_grandparent_of_unknown_gender_has_the_word_of_the_place', () => {
    expect(GRANDPARENTS.map((branch) => grandparentWord(branch, 'unknown'))).toEqual(GRANDPARENTS)
  })
})
