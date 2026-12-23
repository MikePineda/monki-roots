import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smallTree } from '../../../testing/small_tree.ts'
import { buildTreeGraph, UnknownPersonError } from '../tree_graph.ts'
import { paternalSurname } from './paternal_surname.ts'

interface Case {
  name: string
  child: string
  father?: string
  /** The father's father. */
  grandfather?: string
  mother?: string
  /** Paternal surname, basis and maternal surname with a check when it is confirmed. */
  expected: [surname: string, basis: string, maternal?: string] | null
}

const CASES: Case[] = [
  {
    name: 'two surnames with both parents known',
    ...{ child: 'Glimworth Fizzlemoor', father: 'Glimworth', mother: 'Fizzlemoor' },
    expected: ['Glimworth', 'father', 'Fizzlemoor ✓'],
  },
  {
    name: 'two surnames in every generation',
    ...{ child: 'Glimworth Fizzlemoor', father: 'Glimworth Tarnablix', grandfather: 'Glimworth' },
    ...{ mother: 'Fizzlemoor Quandrel' },
    expected: ['Glimworth', 'father', 'Fizzlemoor ✓'],
  },
  {
    name: 'a father whose own two surnames nobody could tell apart',
    ...{ child: 'Glimworth Fizzlemoor', father: 'Glimworth Tarnablix' },
    expected: ['Glimworth', 'father', 'Fizzlemoor'],
  },
  {
    name: 'a mother with another surname',
    ...{ child: 'Glimworth Fizzlemoor', father: 'Glimworth', mother: 'Vexlantis' },
    expected: ['Glimworth', 'father', 'Fizzlemoor'],
  },
  {
    name: 'a compound with particles',
    ...{ child: 'de la Glim y Tarn del Fizz', father: 'De La Glim y Tarn', mother: 'del Fizz' },
    expected: ['de la Glim y Tarn', 'father', 'del Fizz ✓'],
  },
  {
    name: 'a conjunction between the two surnames',
    ...{ child: 'Glimworth y Fizz', father: 'Glimworth y Tarn', mother: 'Fizz' },
    expected: ['Glimworth', 'father', 'Fizz ✓'],
  },
  {
    name: 'a father who spells it with other accents, case and spaces',
    ...{ child: 'Tarnáblix  Fizz', father: ' TARNABLIX', mother: 'fízz' },
    expected: ['Tarnáblix', 'father', 'Fizz ✓'],
  },
  {
    name: 'a doubled letter is another surname',
    ...{ child: 'Glimworth', father: 'Glimmworth' },
    expected: ['Glimworth', 'whole'],
  },
  {
    name: 'no father to compare with',
    ...{ child: 'Glimworth Fizzlemoor', mother: 'Vexlantis' },
    expected: ['Glimworth Fizzlemoor', 'whole'],
  },
  {
    name: 'no father, and a mother who has the second surname',
    ...{ child: 'Glimworth Fizzlemoor', mother: 'Fizzlemoor' },
    expected: ['Glimworth', 'mother', 'Fizzlemoor ✓'],
  },
  {
    name: 'a father without a surname',
    ...{ child: 'Glimworth Fizzlemoor', father: ' ', grandfather: 'Glimworth' },
    expected: ['Glimworth Fizzlemoor', 'whole'],
  },
  {
    name: 'a father with another surname',
    ...{ child: 'Fizzlemoor Glimworth', father: 'Glimworth' },
    expected: ['Fizzlemoor Glimworth', 'whole'],
  },
  {
    name: 'the beginning of a word is not a surname',
    ...{ child: 'Glimworthy', father: 'Glimworth' },
    expected: ['Glimworthy', 'whole'],
  },
  {
    name: 'a shared particle is not a surname',
    ...{ child: 'de la Fizz', father: 'de la Tarn' },
    expected: ['de la Fizz', 'whole'],
  },
  {
    name: 'a shared first half of a saint is not a surname',
    ...{ child: 'San Yortu', father: 'San Quimbo' },
    expected: ['San Yortu', 'whole'],
  },
  {
    name: 'titles of two different places',
    ...{ child: 'Duke of Fizz', father: 'Duke of Tarn' },
    expected: ['Duke of Fizz', 'whole'],
  },
  {
    name: 'the title of the father handed down',
    ...{ child: 'Duke of Fizz', father: 'Duke of Fizz' },
    expected: ['Duke of Fizz', 'father'],
  },
  { name: 'no surname', child: '', father: 'Glimworth', expected: null },
  { name: 'a sign for "unknown"', child: '???', father: 'Glimworth', expected: null },
]

for (const { name, child, father, grandfather, mother, expected } of CASES) {
  test(`test_the_paternal_surname (${name})`, () => {
    const graph = buildTreeGraph(
      smallTree({
        me: {
          surname: child,
          father: father === undefined ? undefined : 'dad',
          mother: mother === undefined ? undefined : 'mum',
        },
        dad: { surname: father, father: grandfather === undefined ? undefined : 'gramps' },
        mum: { surname: mother },
        gramps: { surname: grandfather },
      })
    )
    const found = paternalSurname(graph, 'me')
    const maternal =
      found?.maternal && `${found.maternal.surname}${found.maternal.confirmed ? ' ✓' : ''}`
    assert.deepEqual(
      found && [found.surname, found.basis, ...(maternal ? [maternal] : [])],
      expected
    )
  })
}

test('test_two_surnames_are_split_only_when_the_father_confirms_it', () => {
  const surnames = { surname: 'Glimworth Fizz' }
  const graph = buildTreeGraph(
    smallTree({
      split: { ...surnames, father: 'glimworth' },
      other: { ...surnames, father: 'tarn' },
      orphan: surnames,
      glimworth: { surname: 'Glimworth' },
      tarn: { surname: 'Tarn' },
    })
  )
  const surnameOf = (id: string) => paternalSurname(graph, id)?.surname
  assert.equal(surnameOf('split'), 'Glimworth')
  assert.equal(surnameOf('other'), 'Glimworth Fizz')
  assert.equal(surnameOf('orphan'), 'Glimworth Fizz')
})

test('test_the_key_is_folded_and_the_surname_is_as_recorded', () => {
  const graph = buildTreeGraph(smallTree({ me: { surname: ' TARNÁBLIX\u0000   Fizz' } }))
  const { surname, key } = paternalSurname(graph, 'me')!
  assert.deepEqual([surname, key], ['TARNÁBLIX Fizz', 'tarnablix fizz'])
})

test('test_a_stranger_has_no_surname', () => {
  const graph = buildTreeGraph(smallTree({ me: {} }))
  assert.throws(() => paternalSurname(graph, 'nobody'), UnknownPersonError)
})
