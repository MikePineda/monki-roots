import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smallEvent, smallPlaces } from '../../testing/small_event.ts'
import { smallTree } from '../../testing/small_tree.ts'
import type { SmallTreePerson } from '../../testing/small_tree.ts'
import { migrations, originsByCentury, originsByCountry } from './origins.ts'
import { buildTreeGraph } from './tree_graph.ts'

const graphOf = (persons: Record<string, SmallTreePerson>) =>
  buildTreeGraph(smallTree(persons, { places: smallPlaces('XA', 'XB', 'XC', 'XA?', 'XB?') }))
const born = (placeId: string, year?: number) => ({
  born: { ...smallEvent(null, placeId), year: year ?? null },
})

/** `founder` is reached through both parents. */
const family = graphOf({
  me: { father: 'dad', mother: 'mum', ...born('XC', 1900) },
  dad: { father: 'founder', ...born('XB', 1870) },
  mum: { father: 'founder', ...born('XA?', 1860) },
  founder: { father: 'elder', ...born('XA', 1830) },
  elder: { father: 'eldest', ...born('XA', -20) },
  eldest: { father: 'lost', ...born('XA') },
  lost: born('gone', 1500),
  stranger: born('XA', 1000),
})

test('test_origins_count_each_ancestor_once', () => {
  assert.deepEqual(originsByCountry(family, 'me'), [
    { countryCode: 'XA', certain: 3, approximate: 1, earliestYear: -20, latestYear: 1860 },
    { countryCode: 'XB', certain: 1, approximate: 0, earliestYear: 1870, latestYear: 1870 },
  ])
})

test('test_approximate_countries_are_counted_apart', () => {
  const graph = graphOf({
    me: { father: 'a', mother: 'b' },
    a: born('XA'),
    b: { father: 'c', ...born('XB?') },
    c: born('XB?'),
  })
  const unknown = { earliestYear: null, latestYear: null }
  assert.deepEqual(originsByCountry(graph, 'me'), [
    { countryCode: 'XB', certain: 0, approximate: 2, ...unknown },
    { countryCode: 'XA', certain: 1, approximate: 0, ...unknown },
  ])
})

test('test_origins_can_be_limited_to_some_years', () => {
  const counts = (years: Parameters<typeof originsByCountry>[2]) =>
    originsByCountry(family, 'me', years).map(
      ({ countryCode, certain, approximate }) => `${countryCode} ${certain} ${approximate}`
    )
  assert.deepEqual(counts({ fromYear: 1830, toYear: 1860 }), ['XA 1 1'])
  assert.deepEqual(counts({ fromYear: 1861 }), ['XB 1 0'])
  assert.deepEqual(counts({ toYear: -1 }), ['XA 1 0'])
  assert.deepEqual(counts({ fromYear: 1900, toYear: 1800 }), [])
})

test('test_origins_by_century_go_from_the_earliest', () => {
  assert.deepEqual(originsByCentury(family, 'me'), [
    { century: -1, countries: [{ countryCode: 'XA', certain: 1, approximate: 0 }] },
    {
      century: 19,
      countries: [
        { countryCode: 'XA', certain: 1, approximate: 1 },
        { countryCode: 'XB', certain: 1, approximate: 0 },
      ],
    },
  ])
})

test('test_a_migration_is_a_child_born_in_another_country', () => {
  assert.deepEqual(migrations(family, 'me'), [
    { from: 'XA', to: 'XB', count: 1 },
    { from: 'XB', to: 'XC', count: 1 },
  ])
})

test('test_a_child_counts_once_for_each_country_the_parents_come_from', () => {
  const graph = graphOf({
    me: { father: 'dad', mother: 'mum', ...born('XC') },
    dad: { father: 'a', mother: 'b', ...born('XB') },
    mum: { father: 'c', ...born('XA') },
    a: born('XA'),
    b: born('XA'),
    c: born('XB'),
    brother: { father: 'dad', ...born('XA') },
  })
  assert.deepEqual(migrations(graph, 'me'), [
    { from: 'XA', to: 'XB', count: 1 },
    { from: 'XA', to: 'XC', count: 1 },
    { from: 'XB', to: 'XA', count: 1 },
    { from: 'XB', to: 'XC', count: 1 },
  ])
})

test('test_migrations_can_be_limited_to_the_years_the_child_was_born_in', () => {
  const moves = (years: Parameters<typeof migrations>[2]) =>
    migrations(family, 'me', years).map(({ from, to, count }) => `${from} ${to} ${count}`)
  assert.deepEqual(moves({ fromYear: 1801, toYear: 1900 }), ['XA XB 1', 'XB XC 1'])
  assert.deepEqual(moves({ fromYear: 1871 }), ['XB XC 1'])
  assert.deepEqual(moves({ toYear: 1870 }), ['XA XB 1'])
  assert.deepEqual(moves({ fromYear: 1901 }), [])

  const undated = graphOf({ me: { father: 'dad', ...born('XB') }, dad: born('XA', 1870) })
  assert.equal(migrations(undated, 'me').length, 1)
  assert.deepEqual(migrations(undated, 'me', { fromYear: 1 }), [])
})

test('test_a_tree_without_countries_has_no_origins', () => {
  const graph = graphOf({ me: { father: 'dad', ...born('XA', 1900) } })
  assert.deepEqual(originsByCountry(graph, 'me'), [])
  assert.deepEqual(originsByCentury(graph, 'me'), [])
  assert.deepEqual(migrations(graph, 'me'), [])
})

test('test_a_birth_out_of_its_time_is_in_no_country_and_in_no_migration', () => {
  const graph = buildTreeGraph(
    smallTree(
      {
        me: { father: 'dad', ...born('XB', 1900) },
        dad: { father: 'old', mother: 'guessed', ...born('BR', 1492) },
        old: { father: 'older', ...born('IT', 1470) },
        guessed: born('BR?', 1491),
        older: born('BR', 500),
      },
      { places: smallPlaces('XB', 'BR', 'BR?', 'IT') }
    )
  )

  assert.deepEqual(originsByCountry(graph, 'me'), [
    { countryCode: 'BR', certain: 1, approximate: 0, earliestYear: 1492, latestYear: 1492 },
    { countryCode: 'IT', certain: 1, approximate: 0, earliestYear: 1470, latestYear: 1470 },
  ])
  assert.deepEqual(
    originsByCentury(graph, 'me').map(({ century }) => century),
    [15]
  )
  assert.deepEqual(migrations(graph, 'me'), [
    { from: 'BR', to: 'XB', count: 1 },
    { from: 'IT', to: 'BR', count: 1 },
  ])
})
