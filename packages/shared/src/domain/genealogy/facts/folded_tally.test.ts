import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FoldedTally } from './folded_tally.ts'

const mostShared = (...persons: string[][]) => {
  const tally = new FoldedTally()
  for (const texts of persons) tally.add(texts)
  return tally.mostShared()
}

test('test_spellings_count_together_and_the_usual_one_is_shown', () => {
  assert.deepEqual(mostShared(['DUKE'], ['Dúke'], [' Dúke '], ['Count'], ['Count']), {
    text: 'Dúke',
    count: 3,
  })
})

test('test_one_person_counts_once_and_nothing_shared_is_null', () => {
  assert.equal(mostShared(['Duke', 'duke'], ['Count'], [' ', ''], [' ']), null)
})

test('test_ties_are_alphabetical', () => {
  assert.equal(mostShared(['b'], ['a'], ['A'], ['b'])?.text, 'A')
})
