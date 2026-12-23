import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smallTree } from '../../testing/small_tree.ts'
import {
  ahnentafelGeneration,
  ahnentafelSide,
  ahnentafelToPath,
  ancestorAtAhnentafel,
  childNumber,
  fatherNumber,
  motherNumber,
  pathToAhnentafel,
} from './ahnentafel.ts'
import { buildTreeGraph } from './tree_graph.ts'

test('test_the_father_is_twice_the_number_and_the_mother_one_more', () => {
  assert.equal(fatherNumber(5n), 10n)
  assert.equal(motherNumber(5n), 11n)
  assert.equal(childNumber(11n), 5n)
  assert.equal(childNumber(1n), null)
})

test('test_a_number_and_its_path_convert_both_ways', () => {
  assert.deepEqual(ahnentafelToPath(1n), [])
  assert.deepEqual(ahnentafelToPath(6n), ['mother', 'father'])
  for (let number = 1n; number < 300n; number++) {
    assert.equal(pathToAhnentafel(ahnentafelToPath(number)), number)
  }
})

test('test_generation_and_side_come_from_the_number', () => {
  assert.equal(ahnentafelGeneration(1n), 0)
  assert.equal(ahnentafelGeneration(7n), 2)
  assert.equal(ahnentafelGeneration(8n), 3)
  assert.equal(ahnentafelSide(1n), 'self')
  assert.equal(ahnentafelSide(2n), 'paternal')
  assert.equal(ahnentafelSide(3n), 'maternal')
  assert.equal(ahnentafelSide(11n), 'paternal')
  assert.equal(ahnentafelSide(12n), 'maternal')
})

test('test_numbers_two_hundred_generations_up_stay_exact', () => {
  const path = Array.from({ length: 200 }, () => 'mother' as const)
  assert.equal(pathToAhnentafel(path), 2n ** 201n - 1n)
  assert.equal(ahnentafelGeneration(2n ** 201n - 1n), 200)
})

test('test_numbers_below_one_are_rejected', () => {
  assert.throws(() => ahnentafelGeneration(0n), RangeError)
  assert.throws(() => fatherNumber(-1n), RangeError)
})

test('test_the_person_in_a_position_is_found_or_null', () => {
  const graph = buildTreeGraph(smallTree({ me: { mother: 'mum' }, mum: { father: 'gramps' } }))
  assert.equal(ancestorAtAhnentafel(graph, 'me', 1n), 'me')
  assert.equal(ancestorAtAhnentafel(graph, 'me', 6n), 'gramps')
  assert.equal(ancestorAtAhnentafel(graph, 'me', 4n), null)
})
