import assert from 'node:assert/strict'
import { test } from 'node:test'
import { SeededRandom } from '../../testing/seeded_random.ts'
import { smallTree } from '../../testing/small_tree.ts'
import { ancestorGenerations } from './generations.ts'
import {
  buildTreeGraph,
  DuplicatePersonError,
  NO_PERSON,
  personIndex,
  UnknownPersonError,
} from './tree_graph.ts'
import type { Gender, ParentLink, TreeGraph } from './tree_graph.ts'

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

/** The places of the two parents of "me", as the file lists them: a father and a mother. */
function placesOf(first: Gender | null, second: Gender | null) {
  const graph = buildTreeGraph(
    smallTree({
      me: { ...(first && { father: 'first' }), ...(second && { mother: 'second' }) },
      ...(first && { first: { gender: first } }),
      ...(second && { second: { gender: second } }),
    })
  )
  assert.equal(graph.alternateParentLinks.size, 0)
  return parentsOf(graph, 'me')
}

test('test_a_swapped_couple_takes_the_places_of_their_gender', () => {
  assert.deepEqual(placesOf('female', 'male'), ['second', 'first'])
})

test('test_a_woman_alone_in_the_place_of_the_father_is_the_mother', () => {
  assert.deepEqual(placesOf('female', null), [null, 'first'])
  assert.deepEqual(placesOf(null, 'male'), ['second', null])
})

test('test_a_couple_of_the_same_gender_keeps_both_parents', () => {
  assert.deepEqual(placesOf('male', 'male'), ['first', 'second'])
  assert.deepEqual(placesOf('female', 'female'), ['first', 'second'])
})

test('test_a_parent_of_unknown_gender_keeps_the_recorded_place', () => {
  assert.deepEqual(placesOf('unknown', 'unknown'), ['first', 'second'])
  assert.deepEqual(placesOf('unknown', null), ['first', null])
  assert.deepEqual(placesOf(null, 'unknown'), [null, 'second'])
  // The place of their gender is taken by somebody whose role nothing contradicts.
  assert.deepEqual(placesOf('female', 'unknown'), ['first', 'second'])
  assert.deepEqual(placesOf('unknown', 'male'), ['first', 'second'])
})

test('test_a_parent_without_role_or_gender_leaves_the_place_to_whoever_it_fits', () => {
  const links = [link('me', 'x'), link('me', 'y', { role: 'unknown' })]
  const people = { me: {}, x: { gender: 'female' }, y: { gender: 'unknown' } } as const
  for (const listed of [links, [...links].reverse()]) {
    const graph = buildTreeGraph(smallTree(people, { links: listed }))
    assert.deepEqual(parentsOf(graph, 'me'), ['y', 'x'])
  }
})

test('test_a_woman_left_alone_by_a_cut_is_the_mother', () => {
  const graph = buildTreeGraph(
    smallTree({
      me: { father: 'one', mother: 'two', born: 1700 },
      one: { gender: 'female', born: 1670 },
      two: { gender: 'female', mother: 'me', born: 1730 },
    })
  )
  assert.equal(graph.cycleWarnings[0].cutLink.parentId, 'two')
  assert.deepEqual(parentsOf(graph, 'me'), [null, 'one'])
})

test('test_the_same_links_are_followed_whatever_the_places', () => {
  let moved = 0
  for (let seed = 1; seed <= 500; seed++) {
    const random = new SeededRandom(seed)
    const ids = Array.from({ length: random.between(2, 9) }, (_, at) => `p${at}`)
    const links = Array.from({ length: random.between(1, 20) }, () =>
      link(random.pick(ids), random.pick(ids), {
        role: random.pick(['father', 'mother', 'unknown']),
        preferred: random.chance(0.8),
      })
    )
    const recorded = smallTree(Object.fromEntries(ids.map((id) => [id, {}])), { links })
    // A role settles who is followed, and only a parent without one is placed by gender.
    const roleless = new Set(links.flatMap((one) => (one.role === 'unknown' ? one.parentId : [])))
    const persons = recorded.persons.map((person) => ({
      ...person,
      gender: roleless.has(person.id)
        ? person.gender
        : random.pick<Gender>(['male', 'female', 'unknown']),
    }))
    const [before, after] = [buildTreeGraph(recorded), buildTreeGraph({ ...recorded, persons })]

    assert.deepEqual(after.alternateParentLinks, before.alternateParentLinks, `seed ${seed}`)
    assert.deepEqual(after.cycleWarnings, before.cycleWarnings, `seed ${seed}`)
    for (const id of ids) {
      const [was, is] = [parentsOf(before, id), parentsOf(after, id)]
      assert.deepEqual(new Set(is), new Set(was), `seed ${seed} ${id}`)
      if (is[0] !== was[0]) moved++
    }
  }
  assert.ok(moved > 100, `only ${moved} moved`)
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
