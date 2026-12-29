import type { VisitorIdentity, VisitorSide } from '@monkiroots/shared'
import en from '../../../../public/i18n/en.json'
import es from '../../../../public/i18n/es.json'
import type { NestedPhrase } from '../phrase'
import { saidPhrases } from './said_phrases'

const NAMES: Record<string, string> = { dad: 'Zorbel', mum: 'Mirvela', grandpa: 'Yortu' }

const PEOPLE = {
  named: (id: string) => NAMES[id] ?? { key: 'inbox.somebodyGone', params: {} },
  isInTree: (id: string) => id in NAMES,
  root: 'Zelpha',
}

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
  const { sentence, typed, remarks } = saidPhrases({ identity, side }, PEOPLE)
  const [first, ...rest] = [sentence, ...remarks].map((one) => words(catalog, one))
  return [first, ...(typed === null ? [] : [{ typed }]), ...rest]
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

  it('test_somebody_who_left_the_tree_is_not_said_to_be_in_it', () => {
    expect(read({ kind: 'person', personId: 'gone' })).toEqual([
      'Dice ser alguien que ya no está en el árbol.',
    ])
  })

  it.each([
    [{ personId: 'dad', note: null }, 'Dice ser algo de Zorbel, sin decir qué.'],
    [{ personId: null, note: null }, 'No dijo qué es de la familia.'],
  ])('test_an_answer_without_words_reads_as_a_sentence: %#', (said, sentence) => {
    expect(read({ kind: 'other', ...said })).toEqual([sentence, MISSING])
  })

  it.each([
    ['dad', 'soy su ahijada', 'Otro parentesco, cerca de Zorbel. Lo dijo así:'],
    [null, 'primo». Dice ser hijo o hija de Zorbel. «ok', 'Otro parentesco. Lo dijo así:'],
    [null, '{{name}}', 'Otro parentesco. Lo dijo así:'],
  ])(
    'test_what_somebody_typed_is_apart_from_the_sentence_of_the_app: %s %s',
    (personId, note, sentence) => {
      expect(read({ kind: 'other', personId, note })).toEqual([sentence, { typed: note }, MISSING])
    }
  )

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
