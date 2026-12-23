import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smallTree } from '../../testing/small_tree.ts'
import type { SmallTreePerson } from '../../testing/small_tree.ts'
import { classifyReliability } from './reliability.ts'
import { buildTreeGraph } from './tree_graph.ts'

function reliabilityOf(described: Record<string, SmallTreePerson>, cutoffYear?: number) {
  return Object.fromEntries(classifyReliability(buildTreeGraph(smallTree(described)), cutoffYear))
}

test('test_a_dated_person_with_sources_is_documented', () => {
  assert.equal(reliabilityOf({ me: { born: 1700, sources: 2 } }).me, 'documented')
})

test('test_a_dated_person_with_no_or_uncounted_sources_is_unsourced', () => {
  assert.equal(reliabilityOf({ me: { born: 1700, sources: 0 } }).me, 'unsourced')
  assert.equal(reliabilityOf({ me: { born: 1700, sources: null } }).me, 'unsourced')
})

test('test_a_person_before_the_cutoff_is_legendary_even_with_sources', () => {
  assert.equal(reliabilityOf({ me: { born: 1499, sources: 5 } }).me, 'legendary')
  assert.equal(reliabilityOf({ me: { born: 1500, sources: 5 } }).me, 'documented')
  assert.equal(reliabilityOf({ me: { born: 1650, sources: 5 } }, 1700).me, 'legendary')
})

test('test_the_death_year_decides_when_the_birth_year_is_missing', () => {
  assert.equal(reliabilityOf({ me: { died: 1400 } }).me, 'legendary')
  assert.equal(reliabilityOf({ me: { died: 1600 } }).me, 'unsourced')
})

test('test_an_undated_great_grandmother_of_a_dated_person_is_not_legendary', () => {
  const result = reliabilityOf({
    me: { born: 1950, mother: 'mum' },
    mum: { mother: 'gran' },
    gran: { mother: 'greatGran' },
    greatGran: { sources: 2 },
  })
  assert.equal(result.greatGran, 'documented')
  assert.equal(result.gran, 'unsourced')
})

test('test_an_undated_ancestor_above_a_medieval_line_is_legendary', () => {
  const result = reliabilityOf({
    me: { born: 1520, father: 'a' },
    a: { father: 'b', sources: 3 },
    b: { sources: 3 },
  })
  assert.deepEqual(result, { me: 'unsourced', a: 'legendary', b: 'legendary' })
})

test('test_an_undated_person_with_no_dated_descendants_is_unsourced_not_legendary', () => {
  const result = reliabilityOf({
    me: { father: 'a' },
    a: { father: 'b', sources: 1 },
    b: { born: -50 },
  })
  assert.deepEqual(result, { me: 'unsourced', a: 'documented', b: 'legendary' })
})

test('test_the_years_per_generation_move_the_estimate_across_the_cutoff', () => {
  const graph = buildTreeGraph(smallTree({ me: { born: 1525, father: 'a' } }))
  assert.equal(classifyReliability(graph).get('a'), 'legendary')
  assert.equal(classifyReliability(graph, 1500, 25).get('a'), 'unsourced')
})

test('test_a_living_person_without_dates_is_never_legendary', () => {
  assert.equal(reliabilityOf({ me: { living: true } }).me, 'unsourced')
  const { a } = reliabilityOf({ me: { born: 1500, father: 'a' }, a: { living: true } })
  assert.equal(a, 'unsourced')
})
