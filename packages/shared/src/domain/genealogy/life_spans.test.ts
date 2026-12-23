import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smallTree } from '../../testing/small_tree.ts'
import type { SmallTreePerson } from '../../testing/small_tree.ts'
import { aliveInYear, lifeSpans } from './life_spans.ts'
import { buildTreeGraph } from './tree_graph.ts'

const spansOf = (persons: Record<string, SmallTreePerson>, untilYear = 2000) =>
  lifeSpans(buildTreeGraph(smallTree(persons)), 'me', { untilYear })
/** The one ancestor of a small tree: `c.` marks an estimate. */
const lifeOf = (dad: SmallTreePerson, born?: number) =>
  spansOf({ me: { father: 'dad', born }, dad }).map(
    ({ from, to, fromIsEstimate, toIsEstimate }) =>
      `${fromIsEstimate ? 'c.' : ''}${from} ${toIsEstimate ? 'c.' : ''}${to}`
  )

test('test_a_row_has_the_generation_and_the_branch', () => {
  const spans = spansOf({
    me: { father: 'dad', mother: 'mum', born: 1900, died: 1990 },
    dad: { father: 'gramps', mother: 'gran', born: 1870, died: 1950 },
    mum: { father: 'gramps', born: 1860, died: 1940 },
    gramps: { born: 1830, died: 1900 },
    gran: { born: 1840, died: 1901 },
    stranger: { born: 1830, died: 1900 },
  })
  const exact = { fromIsEstimate: false, toIsEstimate: false }
  assert.deepEqual(spans, [
    { person: 'mum', generation: 1, branch: 0, from: 1860, to: 1940, ...exact },
    { person: 'dad', generation: 1, branch: 0, from: 1870, to: 1950, ...exact },
    { person: 'gramps', generation: 2, branch: 5, from: 1830, to: 1900, ...exact },
    { person: 'gran', generation: 2, branch: 2, from: 1840, to: 1901, ...exact },
  ])
})

test('test_who_was_alive_in_a_given_year', () => {
  const rows = spansOf({
    me: { father: 'a', mother: 'b' },
    a: { father: 'c', born: 1800, died: 1850 },
    b: { father: 'd', born: 1850, died: 1900 },
    c: { born: 1790 },
    d: { living: true, born: 1851 },
  })
  const alive = (year: number) => aliveInYear(rows, year).map(({ person }) => person)
  assert.deepEqual(alive(1789), [])
  assert.deepEqual(alive(1800), ['a', 'c'])
  assert.deepEqual(alive(1850), ['a', 'b', 'c'])
  assert.deepEqual(alive(1851), ['b', 'd'])
  assert.deepEqual(alive(1901), ['d'])
})

test('test_an_unknown_death_is_estimated_and_flagged', () => {
  assert.deepEqual(lifeOf({ born: 1800 }), ['1800 c.1860'])
  assert.deepEqual(lifeOf({ died: 1860 }), ['c.1800 1860'])
  // The recorded one cannot be right.
  assert.deepEqual(lifeOf({ born: 1800, died: 1700 }), ['1800 c.1860'])
  assert.deepEqual(lifeOf({ born: 1800, died: 1800 }), ['1800 1800'])
})

test('test_an_estimated_death_never_passes_the_given_year', () => {
  const persons = {
    me: { father: 'a', mother: 'b', born: 2010 },
    a: { father: 'c', born: 1980 },
    b: {},
    c: { father: 'd', born: 1900, died: 1960 },
    d: { born: 2005 },
  }
  const rows = spansOf(persons, 2000)
  assert.deepEqual(
    rows.map(({ person, from, to, toIsEstimate }) => [person, from, to, toIsEstimate]),
    [
      ['a', 1980, 2000, true],
      ['b', 1980, 2000, true],
      ['c', 1900, 1960, false],
    ]
  )
  assert.equal(aliveInYear(rows, 2000).length, 2)
  assert.deepEqual(aliveInYear(rows, 2001), [])
  assert.equal(spansOf(persons, 2026).find(({ person }) => person === 'a')?.to, 2026)
  assert.equal(spansOf(persons, 2100).find(({ person }) => person === 'a')?.to, 2040)
})

test('test_an_undated_ancestor_takes_the_estimated_year_or_is_left_out', () => {
  assert.deepEqual(lifeOf({}, 1900), ['c.1870 c.1930'])
  assert.deepEqual(lifeOf({}), [])
})

test('test_nothing_is_estimated_about_the_living', () => {
  assert.deepEqual(lifeOf({ living: true, born: 1950 }, 1980), ['1950 null'])
  assert.deepEqual(lifeOf({ living: true }, 1980), [])
})

test('test_years_before_the_common_era_work', () => {
  assert.deepEqual(lifeOf({ born: -30 }), ['-30 c.31'])
  assert.deepEqual(lifeOf({ died: 30 }), ['c.-31 30'])
  assert.deepEqual(lifeOf({ born: -100, died: -50 }), ['-100 -50'])

  const rows = spansOf({ me: { father: 'dad' }, dad: { born: -30, died: 20 } })
  const years = [-31, -30, -1, 0, 1, 20, 21]
  assert.deepEqual(
    years.filter((year) => aliveInYear(rows, year).length === 1),
    [-30, -1, 1, 20]
  )
})
