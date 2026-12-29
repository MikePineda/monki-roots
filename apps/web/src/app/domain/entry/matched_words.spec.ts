import { matchedWords } from './matched_words'

const found = (name: string, typed: string) =>
  matchedWords(name, typed).map(([start, end]) => name.slice(start, end))

describe('matchedWords', () => {
  it.each([
    ['Zorbel Tarnáblix van der Krell', 'zorbel tarnablix', ['Zorbel', 'Tarnáblix']],
    ['Mirvela Skrindle Ombravel', 'Brixa Tarnáblix SKRINDLE', ['Skrindle']],
    ['Quorina Ñandrél', 'ñandrel', ['Ñandrél']],
    ['Zorbel Tarnáblix', 'Pim Ruvenholt', []],
    ['Zorbel Tarnáblix', '', []],
  ])('test_the_typed_words_are_found_whatever_their_case_or_accents: %s', (name, typed, words) => {
    expect(found(name, typed)).toEqual(words)
  })

  it('test_a_particle_is_no_match_by_itself', () => {
    expect(found('Zorbel de la Morplington', 'Ana de la Vorn')).toEqual([])
  })
})
