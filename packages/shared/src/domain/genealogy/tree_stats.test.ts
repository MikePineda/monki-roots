import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smallTree } from '../../testing/small_tree.ts'
import { buildTreeGraph } from './tree_graph.ts'
import { treeStats } from './tree_stats.ts'

const bornIn = (year: number, placeId: string) => ({ year, formal: null, original: null, placeId })
const place = (id: string, countryCode: string | null) => ({
  id,
  name: id,
  lat: null,
  lng: null,
  countryCode,
})
const graph = buildTreeGraph(
  smallTree(
    {
      me: { father: 'dad', mother: 'mum', living: true, born: bornIn(2000, 'p1'), surname: 'Glim' },
      dad: { father: 'x', born: bornIn(1970, 'p2'), sources: 1, surname: ' glim ' },
      mum: { father: 'gramps', born: bornIn(1970, 'p3'), surname: 'Fizz' },
      gramps: { father: 'x', died: 1960 },
      x: { born: bornIn(-50, 'p4') },
      sis: { father: 'dad', living: true, born: 1998 },
    },
    { places: [place('p1', 'XA'), place('p2', 'xa'), place('p3', 'XB'), place('p4', null)] }
  )
)
const stats = treeStats(graph, 'me')

test('test_stats_count_each_ancestor_of_the_root_once', () => {
  assert.equal(stats.distinctAncestors, 4)
})

test('test_the_deepest_generation_follows_the_longest_path', () => {
  assert.equal(stats.deepestGeneration, 3)
})

test('test_the_earliest_year_names_who_holds_it', () => {
  assert.deepEqual(stats.earliest, { year: -50, personId: 'x' })
  assert.equal(treeStats(buildTreeGraph(smallTree({ me: {} })), 'me').earliest, null)
})

test('test_surnames_and_birth_countries_are_counted_without_case_and_blanks', () => {
  assert.equal(stats.distinctSurnames, 2)
  assert.equal(stats.distinctBirthCountries, 2)
})

test('test_living_persons_and_reliability_cover_the_whole_tree', () => {
  assert.equal(stats.livingPersons, 2)
  assert.deepEqual(stats.byReliability, { documented: 1, unsourced: 4, legendary: 1 })
})
