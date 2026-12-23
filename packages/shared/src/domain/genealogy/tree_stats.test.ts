import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smallPlaces } from '../../testing/small_event.ts'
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

test('test_tree_stats_count_distinct_countries', () => {
  const located = (id: string, countryCode: string | null, approximate = false) => ({
    ...place(id, countryCode),
    approximate,
  })
  const family = buildTreeGraph(
    smallTree(
      {
        me: { father: 'dad', mother: 'mum', born: bornIn(2000, 'root') },
        dad: { father: 'gramps', mother: 'gran', born: bornIn(1970, 'a') },
        mum: { mother: 'nan', born: bornIn(1971, 'again') },
        gramps: { born: bornIn(1940, 'b') },
        gran: { born: bornIn(1941, 'aboutA') },
        nan: { mother: 'elder', born: bornIn(1942, 'aboutC') },
        elder: { born: bornIn(1900, 'nowhere') },
        aunt: { father: 'gramps', born: bornIn(1972, 'aunt') },
      },
      {
        places: [
          located('root', 'XR'),
          located('a', 'XA'),
          located('again', 'XA'),
          located('b', 'XB'),
          located('aboutA', 'XA', true),
          located('aboutC', 'XC', true),
          located('nowhere', null),
          located('aunt', 'XD'),
        ],
      }
    )
  )

  const { distinctBirthCountries, approximateBirthCountries } = treeStats(family, 'me')

  // Not those of the root and the aunt, who are no ancestors.
  assert.equal(distinctBirthCountries, 2)
  // `XA` is certain through somebody else.
  assert.equal(approximateBirthCountries, 1)
})

test('test_a_birth_out_of_its_time_names_no_country', () => {
  const misplaced = buildTreeGraph(
    smallTree(
      {
        me: { father: 'dad', mother: 'mum' },
        dad: { born: bornIn(500, 'BR') },
        mum: { born: bornIn(500, 'BR?') },
      },
      { places: smallPlaces('BR', 'BR?') }
    )
  )
  const { distinctBirthCountries, approximateBirthCountries } = treeStats(misplaced, 'me')

  assert.deepEqual([distinctBirthCountries, approximateBirthCountries], [0, 0])
})
