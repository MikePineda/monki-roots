import { nameWords, tellingWords } from './name_words'

describe('the words of a name', () => {
  it('test_case_accents_punctuation_and_extra_spaces_do_not_count', () => {
    expect(nameWords('  Íñigo   de la  MORPLINGTON-Skrindle ')).toEqual([
      ...['inigo', 'de', 'la', 'morplington', 'skrindle'],
    ])
  })

  it('test_a_text_without_a_letter_has_no_words', () => {
    expect(nameWords(' -- ¿? ')).toEqual([])
    expect(nameWords('')).toEqual([])
  })

  it('test_a_pasted_text_is_cut_to_the_words_a_name_may_have', () => {
    expect(nameWords('zel '.repeat(5000))).toHaveLength(12)
  })

  it('test_a_word_beyond_the_letters_that_are_read_is_no_word_of_the_name', () => {
    // 399 letters and a space are read; the surname after them is not.
    expect(nameWords(`${'z'.repeat(399)} Glimworth`)).toEqual(['z'.repeat(399)])
    expect(nameWords(`${'z'.repeat(390)} Glimworth`)).toEqual(['z'.repeat(390), 'glimworth'])
  })

  it('test_particles_and_conjunctions_tell_nothing', () => {
    expect(tellingWords(['maria', 'de', 'los', 'angeles'])).toEqual(['maria', 'angeles'])
    expect(tellingWords(['van', 'der', 'krell'])).toEqual(['krell'])
    expect(tellingWords(['glimworth', 'y', 'skrindle'])).toEqual(['glimworth', 'skrindle'])
  })

  it('test_a_name_made_of_particles_only_keeps_them', () => {
    expect(tellingWords(['ben'])).toEqual(['ben'])
    expect(tellingWords(['santo'])).toEqual(['santo'])
    expect(tellingWords([])).toEqual([])
  })
})
