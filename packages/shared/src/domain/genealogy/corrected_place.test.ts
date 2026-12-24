import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smallTree } from '../../testing/small_tree.ts'
import type { SmallTreePlace } from '../../testing/small_tree.ts'
import { certainCountry, eventCountry } from './event_country.ts'
import { eventPlace, isPlacedOutOfItsTime, placeStanding } from './event_place.ts'
import { farthestBirthplace } from './facts/farthest_birthplace.ts'
import { lineEnds } from './line_ends.ts'
import { migrations, originsByCentury, originsByCountry } from './origins.ts'
import { buildTreeGraph } from './tree_graph.ts'
import { treeStats } from './tree_stats.ts'

const place = (id: string, countryCode: string | null, lng: number) =>
  ({
    ...{ id, name: `Kingdom of ${id}`, standardName: `${id}, Quarzel`, lat: 10, lng, countryCode },
    ...{ precision: 'point', approximate: false },
  }) satisfies SmallTreePlace
const TOWN = place('Town', 'IT', 12)
const NAMESAKE = place('Namesake', 'BR', -50)
const NOWHERE = place('Nowhere', null, 12)
const GUESS = { ...place('Guess', 'IT', 12), approximate: true }
const PLACES = [TOWN, NAMESAKE, NOWHERE, GUESS]
const graph = buildTreeGraph(smallTree({ me: {} }, { places: PLACES }))

const at = (placeId: string | null, year: number | null, correctedCountry?: string | null) => ({
  ...{ year, formal: null, original: null, placeId },
  ...(correctedCountry !== undefined && { correctedCountry }),
})
const written = ({ id, name }: SmallTreePlace) => ({
  ...{ id, name, standardName: null, lat: null, lng: null },
})

test('test_a_corrected_event_is_for_certain_in_that_country_and_at_no_point', () => {
  for (const wrong of PLACES) {
    const event = at(wrong.id, 500, 'GE')

    assert.deepEqual(eventPlace(graph, event), {
      ...written(wrong),
      ...{ countryCode: 'GE', precision: 'country', approximate: false },
    })
    assert.equal(placeStanding(graph, event), 'corrected')
    assert.deepEqual(eventCountry(graph, event), { countryCode: 'GE', approximate: false })
    assert.equal(certainCountry(graph, event), 'GE')
  }
})

test('test_a_doubted_event_keeps_only_what_was_written', () => {
  const event = at('Town', 1700, null)

  assert.deepEqual(eventPlace(graph, event), {
    ...written(TOWN),
    ...{ countryCode: null, precision: 'unknown', approximate: true },
  })
  assert.equal(placeStanding(graph, event), 'doubted')
  assert.equal(eventCountry(graph, event), null)
})

test('test_a_vouched_event_keeps_its_country_and_its_point_before_its_time', () => {
  assert.equal(placeStanding(graph, at('Namesake', 500)), 'out_of_its_time')

  assert.deepEqual(eventPlace(graph, at('Namesake', 500, 'BR')), NAMESAKE)
  assert.equal(placeStanding(graph, at('Namesake', 500, 'BR')), 'vouched')
  assert.equal(certainCountry(graph, at('Namesake', 500, 'BR')), 'BR')
})

test('test_a_vouched_guess_is_certain', () => {
  assert.equal(certainCountry(graph, at('Guess', 500)), null)
  assert.deepEqual(eventPlace(graph, at('Guess', 500, 'IT')), { ...GUESS, approximate: false })
})

test('test_a_country_is_vouched_whatever_case_the_file_wrote_it_in', () => {
  const small = buildTreeGraph(
    smallTree({ me: {} }, { places: [{ ...NAMESAKE, countryCode: 'br' }] })
  )
  assert.equal(placeStanding(small, at('Namesake', 500, 'BR')), 'vouched')
})

test('test_a_correction_wins_over_the_rule_of_the_places_out_of_their_time', () => {
  const event = at('Namesake', 500, 'GE')

  assert.equal(isPlacedOutOfItsTime(graph, at('Namesake', 500)), true)
  assert.equal(isPlacedOutOfItsTime(graph, event), false)
  assert.equal(certainCountry(graph, event), 'GE')
})

test('test_the_rule_applies_to_the_corrected_country_too', () => {
  const early = at('Town', 1491, 'MX')

  assert.equal(placeStanding(graph, early), 'doubted')
  assert.deepEqual(eventPlace(graph, early), eventPlace(graph, at('Town', 1491, null)))
  assert.equal(placeStanding(graph, at('Town', 1492, 'MX')), 'corrected')
  assert.equal(placeStanding(graph, at('Town', null, 'MX')), 'corrected')
  // A point is no country: there is nothing to vouch for.
  assert.equal(placeStanding(graph, at('Nowhere', 1491, 'MX')), 'doubted')
})

test('test_an_event_without_a_known_place_has_no_standing', () => {
  for (const event of [null, at(null, 500, 'GE'), at('gone', 500, 'GE')]) {
    assert.equal(eventPlace(graph, event), null)
    assert.equal(placeStanding(graph, event), null)
  }
  assert.equal(placeStanding(graph, at('Town', 500)), 'recorded')
})

/** Three generations: the last two were written in the same place of Italy. */
const family = (dad?: string | null, grandpa?: string | null) =>
  buildTreeGraph(
    smallTree(
      {
        me: { father: 'dad', born: at('Town', 1950) },
        dad: { father: 'grandpa', born: at('Namesake', 1900, dad) },
        grandpa: { born: at('Namesake', 1800, grandpa) },
      },
      { places: PLACES }
    )
  )

test('test_the_counts_the_map_and_the_moves_take_the_corrected_country', () => {
  const corrected = family('GE', 'FR')

  assert.equal(treeStats(corrected, 'me').distinctBirthCountries, 2)
  assert.deepEqual(
    originsByCountry(corrected, 'me').map(({ countryCode, certain }) => [countryCode, certain]),
    [
      ['FR', 1],
      ['GE', 1],
    ]
  )
  assert.deepEqual(
    originsByCentury(corrected, 'me').map(({ countries }) => countries[0].countryCode),
    ['FR', 'GE']
  )
  assert.deepEqual(migrations(corrected, 'me'), [
    { from: 'FR', to: 'GE', count: 1 },
    { from: 'GE', to: 'IT', count: 1 },
  ])
  assert.deepEqual(lineEnds(corrected, 'me').ends[0].country, {
    ...{ countryCode: 'FR', approximate: false },
  })
})

test('test_the_counts_the_map_and_the_moves_leave_a_doubted_birth_out', () => {
  const doubted = family(null, null)

  assert.equal(treeStats(doubted, 'me').distinctBirthCountries, 0)
  assert.equal(treeStats(doubted, 'me').approximateBirthCountries, 0)
  assert.deepEqual(originsByCountry(doubted, 'me'), [])
  assert.deepEqual(migrations(doubted, 'me'), [])
  assert.equal(lineEnds(doubted, 'me').ends[0].country, null)
})

test('test_no_distance_is_measured_to_a_corrected_birthplace', () => {
  assert.notEqual(farthestBirthplace(family(), 'me'), null)
  assert.notEqual(farthestBirthplace(family('BR', 'BR'), 'me'), null)
  assert.equal(farthestBirthplace(family('GE', null), 'me'), null)
})
