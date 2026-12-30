import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smallEvent } from '../../../testing/small_event.ts'
import { smallTree } from '../../../testing/small_tree.ts'
import { buildTreeGraph, UnknownPersonError } from '../tree_graph.ts'
import { viewerAncestry } from './viewer_ancestry.ts'

const graph = buildTreeGraph(
  smallTree({
    me: { father: 'dad', mother: 'mum', born: 1900 },
    dad: { father: 'gramps', living: true, born: 1870 },
    mum: { givenName: ' ', born: 1871 },
    gramps: { born: 1840, died: 1900 },
    aunt: { father: 'gramps', born: 1880 },
  })
)
const idsOf = (rows: Int32Array) => Array.from(rows, (row) => graph.persons[row].id)
const yearOf = (years: Float64Array, id: string) => years[graph.indexById.get(id)!]

test('test_the_ancestors_are_sorted_out_by_what_a_fact_may_say', () => {
  const ancestry = viewerAncestry(graph, 'me')

  assert.equal(graph.persons[ancestry.viewer].id, 'me')
  assert.deepEqual(idsOf(ancestry.everybody).sort(), ['dad', 'gramps', 'me', 'mum'])
  assert.deepEqual(idsOf(ancestry.deceased).sort(), ['gramps', 'mum'])
  assert.deepEqual(idsOf(ancestry.nameable), ['gramps'])
})

test('test_those_with_a_title_or_an_occupation_are_listed_apart_and_never_the_living', () => {
  const tree = smallTree({
    me: { father: 'dad', mother: 'mum', titles: ['Duke'], occupations: ['Smith'] },
    dad: { father: 'gramps', living: true, titles: ['Duke'], occupations: ['Smith'] },
    mum: { occupations: ['Weaver'] },
    gramps: { titles: ['Baron'] },
  })
  const { titled, withOccupation } = viewerAncestry(buildTreeGraph(tree), 'me')

  const idAt = (row: number) => tree.persons[row].id
  assert.deepEqual(Array.from(titled, idAt), ['gramps'])
  assert.deepEqual(Array.from(withOccupation, idAt), ['mum'])
})

test('test_the_years_are_those_of_deceased_ancestors_only', () => {
  const { birthYears, deathYears } = viewerAncestry(graph, 'me')

  assert.deepEqual([yearOf(birthYears, 'gramps'), yearOf(deathYears, 'gramps')], [1840, 1900])
  assert.deepEqual([yearOf(birthYears, 'mum'), yearOf(deathYears, 'mum')], [1871, Number.NaN])
  for (const id of ['me', 'dad', 'aunt']) assert.equal(yearOf(birthYears, id), Number.NaN, id)
})

test('test_the_places_are_those_of_deceased_ancestors_only', () => {
  const [here, lost, nowhere] = ['P', 'lost', null].map((placeId) => ({
    ...smallEvent('+1800'),
    placeId,
  }))
  const placed = buildTreeGraph(
    smallTree(
      {
        me: { father: 'dad', mother: 'mum', born: here },
        dad: { mother: 'granny', born: here, died: lost },
        mum: { born: nowhere, died: here },
        granny: { living: true, born: here },
      },
      { places: [{ id: 'P', name: 'Fizz', lat: 1, lng: 1, countryCode: 'XA' }] }
    )
  )
  const { birthPlaces, deathPlaces } = viewerAncestry(placed, 'me')
  const idsBy = (places: typeof birthPlaces) =>
    placed.persons.map(({ id }, row) => `${id} ${places[row]?.id ?? '-'}`)

  assert.deepEqual(idsBy(birthPlaces), ['me -', 'dad P', 'mum -', 'granny -'])
  assert.deepEqual(idsBy(deathPlaces), ['me -', 'dad -', 'mum P', 'granny -'])
})

test('test_a_stranger_has_no_ancestry', () => {
  assert.throws(() => viewerAncestry(graph, 'nobody'), UnknownPersonError)
})
