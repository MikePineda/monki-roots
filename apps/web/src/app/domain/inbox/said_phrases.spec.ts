import type { VisitorIdentity, VisitorSide } from '@monkiroots/shared'
import en from '../../../../public/i18n/en.json'
import es from '../../../../public/i18n/es.json'
import type { NestedPhrase } from '../phrase'
import { saidPhrases } from './said_phrases'

const NAMES: Record<string, string> = { dad: 'Zorbel', mum: 'Mirvela', grandpa: 'Yortu' }

/** The words of a phrase in a catalog, as `PhraseTexts` puts them together. */
function words(catalog: object, said: string | NestedPhrase): string {
  if (typeof said === 'string') return said
  const text = said.key
    .split('.')
    .reduce<unknown>((at, part) => (at as Record<string, unknown>)[part], catalog)
  expect(text, said.key).toBeTypeOf('string')
  return (text as string).replace(/\{\{(\w+)\}\}/g, (_, name: string) =>
    words(catalog, said.params[name])
  )
}
const read = (identity: VisitorIdentity, side: VisitorSide | null = null, catalog: object = es) => {
  const { sentence, remarks } = saidPhrases({ identity, side }, (id) => NAMES[id], 'Zelpha')
  return [sentence, ...remarks].map((one) => words(catalog, one).replace(/[\u2068\u2069]/g, ''))
}
const child = (through: string, partner: string | null = null): VisitorIdentity => ({
  ...{ kind: 'descendant', ancestor: 'dad', through, partner },
})
const MISSING =
  'No encontró su nombre en el árbol. Si falta, se agrega donde armas el árbol, no en esta app.'

describe('saidPhrases', () => {
  it('test_somebody_of_the_tree_says_who_they_are_and_nobody_is_missing', () => {
    expect(read({ kind: 'person', personId: 'dad' })).toEqual([
      'Dice ser Zorbel.',
      'Esa persona ya está en el árbol.',
    ])
  })

  it.each([
    [child('f', 'mum'), 'Dice ser hijo o hija de Zorbel y de Mirvela.'],
    [child('f'), 'Dice ser hijo o hija de Zorbel.'],
    [child('mf'), 'Dice ser nieto o nieta de Zorbel, por su mamá.'],
    [child('ff', 'mum'), 'Dice ser nieto o nieta de Zorbel y de Mirvela, por su papá.'],
    // The nearest first: my mother, her father, his father.
    [child('mff'), 'Dice ser bisnieto o bisnieta de Zorbel, por el papá de su mamá.'],
    [child('fmf'), 'Dice ser bisnieto o bisnieta de Zorbel, por la mamá de su papá.'],
  ])('test_a_descendant_says_of_whom_and_through_whom: %#', (identity, sentence) => {
    expect(read(identity)).toEqual([sentence, MISSING])
  })

  it.each([
    [
      { personId: 'dad', note: 'soy su ahijada' },
      'Otro parentesco, cerca de Zorbel: «soy su ahijada».',
    ],
    [{ personId: null, note: 'me crió Ombria' }, 'Otro parentesco: «me crió Ombria».'],
    [{ personId: 'dad', note: null }, 'Dice ser algo de Zorbel, sin decir qué.'],
    [{ personId: null, note: null }, 'No dijo qué es de la familia.'],
  ])('test_an_answer_in_their_own_words_reads_as_a_sentence: %#', (said, sentence) => {
    expect(read({ kind: 'other', ...said })).toEqual([sentence, MISSING])
  })

  it.each<[VisitorSide | null, string[]]>([
    ['paternal', ['Viene del lado del papá de Zelpha.']],
    ['maternal', ['Viene del lado de la mamá de Zelpha.']],
    ['both', ['Viene de los dos lados de la familia de Zelpha.']],
    ['unknown', []],
    [null, []],
  ])('test_the_side_is_said_where_nothing_else_places_them: %s', (side, remark) => {
    expect(read({ kind: 'other', personId: null, note: null }, side).slice(1, -1)).toEqual(remark)
    expect(read({ kind: 'person', personId: 'dad' }, side)).toHaveLength(2)
  })

  it('test_what_was_typed_keeps_its_own_direction_inside_the_sentence', () => {
    const { sentence } = saidPhrases(
      { identity: { kind: 'other', personId: null, note: 'שלום' }, side: null },
      (id) => id,
      ''
    )
    expect(sentence.params['note']).toBe('\u2068שלום\u2069')
  })

  it('test_every_way_up_has_its_words_in_both_languages', () => {
    const ways = ['m', 'f'].flatMap((a) => [
      a,
      ...['m', 'f'].flatMap((b) => [a + b, ...['m', 'f'].map((c) => a + b + c)]),
    ])
    expect(ways).toHaveLength(14)
    for (const catalog of [es, en]) {
      for (const through of ways) expect(read(child(through), null, catalog)[0]).toContain('Zorbel')
    }
  })
})
