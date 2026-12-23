import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smallTree } from '../../../testing/small_tree.ts'
import { buildTreeGraph, UnknownPersonError } from '../tree_graph.ts'
import { findSurname } from './find_surname.ts'

const surnames = ['Tarnáblix', 'de la Tarn', 'TARNABLIX', 'Tarnmoor', 'Fizz (Tarn)', 'Glim.*', '']
const graph = buildTreeGraph(
  smallTree({
    me: { father: 'p0' },
    ...Object.fromEntries(
      surnames.map((surname, at) => [`p${at}`, { surname, mother: `p${at + 1}` }])
    ),
  })
)
const found = (text: string) => findSurname(graph, 'me', text).surnames.map(({ key }) => key)

test('test_surnames_that_start_with_the_text_go_first', () => {
  assert.deepEqual(found('TÁRN'), ['tarnablix', 'tarnmoor', 'de la tarn', 'fizz (tarn)'])
  assert.deepEqual(findSurname(graph, 'me', ' tarna').surnames, [
    { surname: 'TARNABLIX', key: 'tarnablix', ancestors: 2, nearestGeneration: 1 },
  ])
})

test('test_the_search_text_is_never_a_pattern', () => {
  assert.deepEqual(found('.*'), ['glim.*'])
  assert.deepEqual(found('(tarn)'), ['fizz (tarn)'])
  for (const text of ['^tarn', 'tarn|fizz', '[a-z]', '(a', '\\', '(a+)+$']) {
    assert.deepEqual(found(text), [], text)
  }
})

test('test_the_answer_is_capped_and_says_how_many_match', () => {
  const { total, surnames: first } = findSurname(graph, 'me', 'tarn', 1)
  assert.equal(total, 4)
  assert.deepEqual(
    first.map(({ key }) => key),
    ['tarnablix']
  )
})

test('test_no_text_finds_nothing_and_a_huge_one_is_harmless', () => {
  assert.deepEqual(findSurname(graph, 'me', ' \u0000 '), { total: 0, surnames: [] })
  assert.deepEqual(found('tarn '.repeat(1_000_000)), [])
  assert.throws(() => findSurname(graph, 'nobody', 'tarn'), UnknownPersonError)
})
