import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smallTree } from '../../testing/small_tree.ts'
import { ancestorGenerations } from './generations.ts'
import {
  buildTreeGraph,
  DuplicatePersonError,
  NO_PERSON,
  personIndex,
  UnknownPersonError,
} from './tree_graph.ts'
import type { ParentLink, TreeGraph } from './tree_graph.ts'

function link(childId: string, parentId: string, more: Partial<ParentLink> = {}): ParentLink {
  return { childId, parentId, role: 'father', lineage: 'unknown', preferred: true, ...more }
}

function parentsOf(graph: TreeGraph, id: string) {
  const index = personIndex(graph, id)
  const idAt = (at: number) => (at === NO_PERSON ? null : graph.persons[at].id)
  return [idAt(graph.fatherOf[index]), idAt(graph.motherOf[index])]
}

test('test_preferred_parents_are_indexed_by_role', () => {
  const graph = buildTreeGraph(smallTree({ me: { father: 'dad', mother: 'mum' } }))
  assert.deepEqual(parentsOf(graph, 'me'), ['dad', 'mum'])
  assert.deepEqual(parentsOf(graph, 'dad'), [null, null])
})

test('test_ancestry_ignores_links_that_are_not_preferred_and_keeps_them_as_alternates', () => {
  const adoptive = link('me', 'other', { preferred: false, lineage: 'adoptive' })
  const graph = buildTreeGraph(
    smallTree({ me: { father: 'dad' }, other: {} }, { links: [adoptive] })
  )
  assert.deepEqual(parentsOf(graph, 'me'), ['dad', null])
  assert.deepEqual([...ancestorGenerations(graph, 'me').keys()], ['me', 'dad'])
  assert.deepEqual(graph.alternateParentLinks.get('me'), [adoptive])
})

test('test_a_second_preferred_father_becomes_an_alternate', () => {
  const second = link('me', 'other')
  const graph = buildTreeGraph(smallTree({ me: { father: 'dad' }, other: {} }, { links: [second] }))
  assert.deepEqual(parentsOf(graph, 'me'), ['dad', null])
  assert.deepEqual(graph.alternateParentLinks.get('me'), [second])
})

test('test_a_preferred_parent_without_role_takes_the_place_of_their_gender', () => {
  const links = [link('me', 'x', { role: 'unknown' }), link('me', 'y', { role: 'unknown' })]
  const graph = buildTreeGraph(
    smallTree({ me: {}, x: { gender: 'female' }, y: { gender: 'unknown' } }, { links })
  )
  assert.deepEqual(parentsOf(graph, 'me'), ['y', 'x'])
})

test('test_a_parent_without_role_never_displaces_an_explicit_one', () => {
  const links = [link('me', 'x', { role: 'unknown' }), link('me', 'dad')]
  const graph = buildTreeGraph(smallTree({ me: {}, x: { gender: 'male' }, dad: {} }, { links }))
  assert.deepEqual(parentsOf(graph, 'me'), ['dad', null])
})

test('test_the_same_person_cannot_be_both_parents_of_a_child', () => {
  const links = [link('me', 'x'), link('me', 'x', { role: 'mother' })]
  const graph = buildTreeGraph(smallTree({ me: {}, x: {} }, { links }))
  assert.deepEqual(parentsOf(graph, 'me'), ['x', null])
})

test('test_children_come_before_their_parents_in_the_topological_order', () => {
  const graph = buildTreeGraph(
    smallTree({
      me: { father: 'dad', mother: 'gran' },
      dad: { mother: 'gran' },
      sis: { father: 'dad' },
    })
  )
  const order = Array.from(graph.topologicalOrder, (index) => graph.persons[index].id)
  assert.equal(order.length, 4)
  assert.ok(order.indexOf('me') < order.indexOf('dad'))
  assert.ok(order.indexOf('sis') < order.indexOf('dad'))
  assert.ok(order.indexOf('dad') < order.indexOf('gran'))
})

test('test_links_to_persons_outside_the_tree_are_reported_and_not_followed', () => {
  const dangling = link('me', 'ghost')
  const graph = buildTreeGraph(smallTree({ me: {} }, { links: [dangling] }))
  assert.deepEqual(parentsOf(graph, 'me'), [null, null])
  assert.deepEqual(graph.danglingParentLinks, [dangling])
})

test('test_a_graph_with_a_cycle_is_cut_from_the_root_up_and_carries_the_warning', () => {
  const graph = buildTreeGraph(
    smallTree({ me: { father: 'b' }, b: { father: 'a' }, a: { father: 'b' } })
  )
  assert.deepEqual(parentsOf(graph, 'b'), ['a', null])
  assert.deepEqual(parentsOf(graph, 'a'), [null, null])
  assert.equal(graph.topologicalOrder.length, 3)
  assert.deepEqual(
    graph.cycleWarnings.map(({ sampleIds, reason }) => ({ sampleIds, reason })),
    [{ sampleIds: ['a', 'b'], reason: 'back_edge' }]
  )
})

test('test_the_graph_uses_the_years_of_its_persons_to_choose_the_cut', () => {
  const graph = buildTreeGraph(
    smallTree({
      me: { father: 'a' },
      a: { father: 'b', born: 1700 },
      b: { father: 'a', born: 1730 },
    })
  )
  assert.deepEqual(parentsOf(graph, 'b'), ['a', null])
  assert.equal(graph.cycleWarnings[0].reason, 'impossible_dates')
})

test('test_two_persons_with_the_same_id_are_rejected', () => {
  const tree = smallTree({ me: {} })
  tree.persons.push({ ...tree.persons[0] })
  assert.throws(() => buildTreeGraph(tree), DuplicatePersonError)
})

test('test_an_unknown_root_is_a_typed_error', () => {
  const graph = buildTreeGraph(smallTree({ me: {} }))
  assert.throws(() => ancestorGenerations(graph, 'nobody'), UnknownPersonError)
})
