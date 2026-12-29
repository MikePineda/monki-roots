import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smallTree } from '../../testing/small_tree.ts'
import { isPlaceOutside } from './place_outside.ts'
import { buildTreeGraph, isRecorded, personIndex } from './tree_graph.ts'

/**
 * Two records, and then two rows that are none: somebody a tree is drawn from without
 * having them, and the relative between them and `mum`. `mum` has a father and no mother.
 */
const whole = buildTreeGraph(
  smallTree({
    gramps: { surname: 'Quillfen' },
    mum: { father: 'gramps', surname: 'Quillfen' },
    between: { mother: 'mum' },
    you: { father: 'between' },
  })
)
const graph = { ...whole, recordedPersons: 2 }
const you = personIndex(graph, 'you')
const mum = personIndex(graph, 'mum')

test('test_the_rows_after_the_records_are_no_records', () => {
  assert.deepEqual(
    ['gramps', 'mum', 'between', 'you'].map((id) => isRecorded(graph, personIndex(graph, id))),
    [true, true, false, false]
  )
})

test('test_the_place_of_somebody_who_is_no_record_is_outside_the_tree', () => {
  assert.equal(isPlaceOutside(graph, you, []), true)
  assert.equal(isPlaceOutside(graph, you, ['father']), true)
})

test('test_a_parent_that_nobody_gave_to_somebody_who_is_no_record_is_outside_and_so_is_all_above', () => {
  assert.equal(isPlaceOutside(graph, you, ['mother']), true)
  assert.equal(isPlaceOutside(graph, you, ['mother', 'father', 'mother']), true)
  assert.equal(isPlaceOutside(graph, you, ['father', 'father']), true)
})

test('test_a_record_and_the_gaps_above_it_are_of_the_tree', () => {
  assert.equal(isPlaceOutside(graph, you, ['father', 'mother']), false)
  assert.equal(isPlaceOutside(graph, you, ['father', 'mother', 'father']), false)
  // Nobody recorded the mother of mum: a gap that somebody may fill, and so is what is above it.
  assert.equal(isPlaceOutside(graph, you, ['father', 'mother', 'mother']), false)
  assert.equal(isPlaceOutside(graph, you, ['father', 'mother', 'mother', 'father']), false)
})

test('test_no_place_above_a_record_is_outside_a_tree_of_records', () => {
  for (const path of [[], ['father'], ['mother'], ['mother', 'mother']] as const) {
    assert.equal(isPlaceOutside(graph, mum, path), false)
    assert.equal(isPlaceOutside(whole, personIndex(whole, 'you'), path), false)
  }
})
