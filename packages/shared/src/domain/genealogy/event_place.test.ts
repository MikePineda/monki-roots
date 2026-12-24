import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { readsCorrections, readsPlaces } from '../../testing/reads_places.ts'
import { smallTree } from '../../testing/small_tree.ts'
import type { SmallTreePlace } from '../../testing/small_tree.ts'
import { eventPlace, isPlacedOutOfItsTime } from './event_place.ts'
import { buildTreeGraph } from './tree_graph.ts'

const NAMESAKE = {
  ...{ id: 'namesake', name: 'Kingdom of Zandrobar', lat: -10, lng: -50, countryCode: 'BR' },
  ...{ standardName: 'Zandrobar, Quarzel, Brazil', precision: 'point', approximate: false },
} satisfies SmallTreePlace
const graph = buildTreeGraph(smallTree({ me: {} }, { places: [NAMESAKE] }))
const at = (year: number | null, placeId: string | null = 'namesake') => ({
  ...{ year, formal: null, original: null, placeId },
})

test('test_an_event_out_of_its_time_keeps_only_what_was_written', () => {
  assert.deepEqual(eventPlace(graph, at(500)), {
    ...{ id: 'namesake', name: 'Kingdom of Zandrobar', standardName: null },
    ...{ lat: null, lng: null, countryCode: null, precision: 'unknown', approximate: true },
  })
  assert.equal(isPlacedOutOfItsTime(graph, at(500)), true)
})

test('test_a_place_without_a_country_is_judged_by_its_point', () => {
  const nameless = { ...NAMESAKE, countryCode: null }
  const point = buildTreeGraph(smallTree({ me: {} }, { places: [nameless] }))

  assert.equal(eventPlace(point, at(500))?.lat, null)
  assert.equal(isPlacedOutOfItsTime(point, at(500)), true)
  assert.deepEqual(eventPlace(point, at(1700)), nameless)
})

test('test_the_same_place_is_right_for_a_recent_event', () => {
  assert.deepEqual(eventPlace(graph, at(1700)), NAMESAKE)
  assert.equal(isPlacedOutOfItsTime(graph, at(1700)), false)
  assert.equal(isPlacedOutOfItsTime(graph, at(500)), true)
})

test('test_an_event_without_a_year_keeps_its_place', () => {
  assert.deepEqual(eventPlace(graph, at(null)), NAMESAKE)
  assert.equal(isPlacedOutOfItsTime(graph, at(null)), false)
})

test('test_an_event_without_a_known_place_has_none', () => {
  for (const event of [null, at(500, null), at(500, 'gone')]) {
    assert.equal(eventPlace(graph, event), null)
    assert.equal(isPlacedOutOfItsTime(graph, event), false)
  }
})

/** The files of the domain that do it, tests aside. */
function domainFiles(doIt: (source: string) => boolean): string[] {
  const root = join(import.meta.dirname, '..')
  return readdirSync(root, { recursive: true, encoding: 'utf8' })
    .filter((path) => path.endsWith('.ts') && !path.endsWith('.test.ts'))
    .filter((path) => doIt(readFileSync(join(root, path), 'utf8')))
    .map((path) => path.split(/[\\/]/).at(-1)!)
    .sort()
}

test('test_the_domain_reads_a_place_of_the_graph_in_one_file', () => {
  // Whoever else is here skips the rule: `eventPlace` gives the place of an event. The
  // others carry the whole list, to write it down or to leave out the living.
  assert.deepEqual(domainFiles(readsPlaces), [
    ...['compact_snapshot_writer.ts', 'event_place.ts', 'living_redaction.ts'],
    ...['snapshot_codec.ts', 'tree_graph.ts'],
  ])
})

test('test_the_domain_reads_what_the_owner_says_of_an_event_in_one_file', () => {
  // The others declare it or carry it.
  assert.deepEqual(domainFiles(readsCorrections), [
    ...['compact_snapshot_reader.ts', 'compact_snapshot_writer.ts', 'event_place.ts'],
    'tree_graph.ts',
  ])
})
