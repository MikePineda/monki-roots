import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smallTree } from '../../../testing/small_tree.ts'
import { buildTreeGraph, UnknownPersonError } from '../tree_graph.ts'
import { surnamesByGeneration } from './surnames_by_generation.ts'

test('test_each_generation_has_its_surnames_up_to_the_last_known_ancestor', () => {
  const graph = buildTreeGraph(
    smallTree({
      me: { surname: 'Glim', father: 'f', mother: 'm' },
      f: { surname: 'GLIM', father: 'ff', mother: 'fm' },
      m: { surname: 'Fizz', father: 'mf', mother: 'mm' },
      ff: { surname: 'Glim' },
      fm: { surname: 'Fizz' },
      mf: { surname: 'Fizz', father: 'mff' },
      mm: { surname: '' },
      mff: { surname: '' },
    })
  )
  assert.deepEqual(surnamesByGeneration(graph, 'me'), [
    {
      ...{ generation: 1, ancestors: 2, withSurname: 2, distinct: 2 },
      top: [
        { surname: 'Fizz', key: 'fizz', ancestors: 1 },
        { surname: 'GLIM', key: 'glim', ancestors: 1 },
      ],
    },
    {
      ...{ generation: 2, ancestors: 4, withSurname: 3, distinct: 2 },
      top: [
        { surname: 'Fizz', key: 'fizz', ancestors: 2 },
        { surname: 'GLIM', key: 'glim', ancestors: 1 },
      ],
    },
    { generation: 3, ancestors: 1, withSurname: 0, distinct: 0, top: [] },
  ])
  assert.deepEqual(surnamesByGeneration(graph, 'mff'), [])
  assert.throws(() => surnamesByGeneration(graph, 'nobody'), UnknownPersonError)
})

test('test_an_ancestor_of_two_generations_counts_in_the_nearest', () => {
  const graph = buildTreeGraph(
    smallTree({
      me: { father: 'f', mother: 'm' },
      f: { father: 'old' },
      m: { father: 'mf' },
      mf: { father: 'old' },
      old: { surname: 'Glim' },
    })
  )
  assert.deepEqual(
    surnamesByGeneration(graph, 'me').map(({ ancestors }) => ancestors),
    [2, 2]
  )
})
