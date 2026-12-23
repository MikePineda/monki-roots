import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smallEvent, smallPlaces } from '../../testing/small_event.ts'
import { smallTree } from '../../testing/small_tree.ts'
import { certainCountry, eventCountry } from './event_country.ts'
import { buildTreeGraph } from './tree_graph.ts'

const graph = buildTreeGraph(smallTree({ me: {} }, { places: smallPlaces('xa', 'XB?', '') }))
const at = (placeId: string | null) => smallEvent(null, placeId)

test('test_an_event_happened_in_the_country_of_its_place', () => {
  assert.deepEqual(eventCountry(graph, at('xa')), { countryCode: 'XA', approximate: false })
  assert.deepEqual(eventCountry(graph, at('XB?')), { countryCode: 'XB', approximate: true })
  assert.deepEqual(
    [certainCountry(graph, at('xa')), certainCountry(graph, at('XB?'))],
    ['XA', null]
  )
})

test('test_an_event_without_a_known_country_has_none', () => {
  for (const event of [null, at(null), at('gone'), at('')]) {
    assert.equal(eventCountry(graph, event), null)
    assert.equal(certainCountry(graph, event), null)
  }
})
