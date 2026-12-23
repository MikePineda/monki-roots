import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smallTree } from '../../testing/small_tree.ts'
import type { SmallTreePerson } from '../../testing/small_tree.ts'
import { longestLines } from './longest_lines.ts'
import type { AncestorLine, LongestLinesOptions } from './longest_lines.ts'
import { buildTreeGraph } from './tree_graph.ts'

const linesOf = (described: Record<string, SmallTreePerson>, options?: LongestLinesOptions) =>
  longestLines(buildTreeGraph(smallTree(described)), 'me', options)
const ids = (lines: AncestorLine[]) => lines.map(({ personIds }) => personIds.join(' '))

const family: Record<string, SmallTreePerson> = {
  me: { father: 'dad', mother: 'mum', born: 1900 },
  dad: { father: 'ff', mother: 'fm', born: 1870 },
  mum: { father: 'mf', born: 1870 },
  ff: { father: 'ff1', born: 1840 },
  ff1: { born: 1810 },
  fm: { born: 1840 },
  mf: { father: 'mf1', born: 1840 },
  mf1: { father: 'mf2', born: 1500 },
  mf2: { born: 1450 },
}

test('test_the_longest_line_runs_from_the_root_to_the_farthest_ancestor', () => {
  assert.deepEqual(linesOf(family).overall, [
    { personIds: ['me', 'mum', 'mf', 'mf1', 'mf2'], generations: 4, lastYear: 1450 },
  ])
})

test('test_there_is_a_longest_line_through_each_known_grandparent', () => {
  const { byGrandparent } = linesOf(family)
  assert.deepEqual(ids(byGrandparent.fathersFather), ['me dad ff ff1'])
  assert.deepEqual(ids(byGrandparent.fathersMother), ['me dad fm'])
  assert.deepEqual(ids(byGrandparent.mothersFather), ['me mum mf mf1 mf2'])
  assert.deepEqual(byGrandparent.mothersMother, [])
})

test('test_the_documented_ranking_stops_before_the_first_legendary_person', () => {
  const { overall, byGrandparent } = linesOf(family, { ranking: 'documented' })
  // Three lines of three generations: mf1 is the oldest end.
  assert.deepEqual(ids(overall), ['me mum mf mf1'])
  assert.deepEqual(ids(byGrandparent.mothersFather), ['me mum mf mf1'])
})

test('test_the_documented_ranking_climbs_through_undated_ancestors_until_their_estimate_is_legendary', () => {
  const undated = {
    me: { father: 'a', born: 1600 },
    a: { father: 'b' },
    b: { father: 'c' },
    c: { father: 'd' },
    d: {},
  }
  // Estimates: 1570, 1540, 1510 and 1480.
  assert.deepEqual(ids(linesOf(undated, { ranking: 'documented' }).overall), ['me a b c'])
  assert.deepEqual(ids(linesOf(undated, { ranking: 'documented', generationYears: 20 }).overall), [
    'me a b c d',
  ])
})

test('test_the_documented_ranking_has_no_line_through_a_legendary_grandparent', () => {
  const { byGrandparent } = linesOf(family, { ranking: 'documented', cutoffYear: 1850 })
  assert.deepEqual(byGrandparent.fathersFather, [])
})

test('test_equal_lines_prefer_the_earliest_last_year', () => {
  const described = { me: { father: 'a', mother: 'b' }, a: { born: 1700 }, b: { born: -20 } }
  assert.deepEqual(ids(linesOf(described, { limit: 2 }).overall), ['me b', 'me a'])
})

test('test_equal_lines_put_unknown_years_last_and_then_the_smallest_id_first', () => {
  const undated = { me: { father: 'b', mother: 'a' } }
  assert.deepEqual(ids(linesOf(undated, { limit: 2 }).overall), ['me a', 'me b'])
  const oneDated = { me: { father: 'b', mother: 'a' }, b: { born: 1700 } }
  assert.deepEqual(ids(linesOf(oneDated, { limit: 2 }).overall), ['me b', 'me a'])
})

test('test_the_top_lines_end_at_different_ancestors', () => {
  const described = {
    me: { father: 'dad', mother: 'mum' },
    dad: { father: 'x' },
    mum: { father: 'x', mother: 'y' },
    x: { born: 1700 },
    y: { born: 1750 },
  }
  // Both ways to x are equally long: the smallest id wins below it.
  assert.deepEqual(ids(linesOf(described, { limit: 10 }).overall), ['me dad x', 'me mum y'])
})

test('test_the_limit_caps_the_number_of_lines', () => {
  assert.equal(linesOf(family, { limit: 2 }).overall.length, 2)
  assert.equal(linesOf(family, { limit: 0 }).overall.length, 0)
})

test('test_a_root_without_parents_is_a_line_of_zero_generations', () => {
  assert.deepEqual(linesOf({ me: { born: 1900 } }).overall, [
    { personIds: ['me'], generations: 0, lastYear: 1900 },
  ])
})
