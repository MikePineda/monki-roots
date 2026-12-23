import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smallTree } from '../../testing/small_tree.ts'
import type { SmallTreePerson } from '../../testing/small_tree.ts'
import { estimatedYear, estimatedYears } from './estimated_year.ts'
import { buildTreeGraph } from './tree_graph.ts'

const graphOf = (described: Record<string, SmallTreePerson>) => buildTreeGraph(smallTree(described))

test('test_a_known_year_is_no_estimate', () => {
  const graph = graphOf({ me: { born: 1700, died: 1750 }, a: { died: 1690 } })
  assert.deepEqual(estimatedYear(graph, 'me'), { year: 1700, isEstimate: false })
  assert.deepEqual(estimatedYear(graph, 'a'), { year: 1690, isEstimate: false })
})

test('test_an_undated_person_is_estimated_thirty_years_before_the_earliest_child', () => {
  const graph = graphOf({
    me: { born: 1720, father: 'dad' },
    sis: { born: 1712, father: 'dad' },
    undatedSis: { father: 'dad' },
  })
  assert.deepEqual(estimatedYear(graph, 'dad'), { year: 1682, isEstimate: true })
})

test('test_estimates_add_up_over_several_undated_generations', () => {
  const graph = graphOf({ me: { born: 1700, father: 'a' }, a: { mother: 'b' }, b: { father: 'c' } })
  assert.equal(estimatedYear(graph, 'c')?.year, 1610)
  assert.equal(estimatedYear(graph, 'c', 25)?.year, 1625)
})

test('test_an_estimate_skips_the_year_zero', () => {
  assert.equal(estimatedYear(graphOf({ me: { born: 10, father: 'dad' } }), 'dad')?.year, -21)
})

test('test_a_person_without_dated_descendants_has_no_estimate', () => {
  const graph = graphOf({
    me: { father: 'dad' },
    dad: { father: 'gramps' },
    gramps: { born: 1600 },
  })
  assert.equal(estimatedYear(graph, 'dad'), null)
  assert.deepEqual([...estimatedYears(graph).keys()], ['gramps'])
})
