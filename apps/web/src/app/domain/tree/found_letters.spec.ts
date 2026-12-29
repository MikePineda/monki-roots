import { foundLetters } from './found_letters'

/** The letters that were found, as they are written in the name. */
const found = (name: string, text: string) =>
  foundLetters(name, text).map(([start, end]) => name.slice(start, end))

describe('foundLetters', () => {
  it.each([
    ['the beginning of a word', 'Krellia van der Krell', 'krell', ['Krell', 'Krell']],
    ['without accents or case', 'Íñigo Glimworth', 'iNIGO', ['Íñigo']],
    ['each word that was typed', 'Zelpha Glimworth', 'glim zel', ['Zel', 'Glim']],
    ['inside a word when none begins so', 'Zelpha Glimworth', 'worth', ['worth']],
    ['a letter that stands for two', 'Preußler', 'preuss', ['Preuß']],
    ['half of a letter that stands for two', 'Preußler', 'preus', ['Preuß']],
    ['a word with a sign in it', "Ombria D'Orvell", 'orvell', ['Orvell']],
    ['nothing', 'Zelpha Glimworth', 'xyz', []],
    ['nothing without a text', 'Zelpha Glimworth', ' ', []],
    ['nothing without a name', '', 'zel', []],
  ])('test_the_letters_that_were_looked_for_are_found: %s', (_, name, text, letters) => {
    expect(found(name, text)).toEqual(letters)
  })

  it('test_an_accent_written_as_a_sign_of_its_own_goes_with_its_letter', () => {
    const name = 'Ñandrél'.normalize('NFD')

    expect(found(name, 'nandrel')).toEqual([name])
    expect(found(name, 'n')).toEqual([name.slice(0, 2)])
  })

  it('test_the_beginning_of_a_word_wins_over_the_inside_of_another', () => {
    expect(foundLetters('Glimworth Wor', 'wor')).toEqual([[10, 13]])
  })
})
