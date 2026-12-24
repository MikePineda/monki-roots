import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readsCorrections, readsPlaces } from './reads_places.ts'

const READERS = [
  'graph.placesById.get(id)',
  'const { placesById: all } = graph',
  'const { places } = tree.graph.tree',
  'const { persons, places: all } = tree',
  'const {\n  persons,\n  places,\n} = tree',
  'graph.tree.places.find(isIt)',
  'tree?.places.at(0)',
  "tree['places']",
  'const first = ({ places }: TreeData) => places[0]',
  'const first = ({ places }) => places[0]',
  'function first({ places }) { return places[0] }',
]
const OTHERS = [
  'this.places().map(show)',
  '[...places.values()]',
  'places.filter(isTheirs)',
  '/** Not `tree.places`: ask `eventPlace`. */',
  '  // Not `tree.places`.',
  'paint({ places })',
]

for (const source of READERS) {
  test(`test_a_reader_of_places_is_found: ${source.replaceAll('\n', ' ')}`, () => {
    assert.equal(readsPlaces(source), true)
  })
}

for (const source of OTHERS) {
  test(`test_another_use_of_the_word_is_no_reader: ${source}`, () => {
    assert.equal(readsPlaces(source), false)
  })
}

test('test_a_reader_of_what_the_owner_says_is_found', () => {
  assert.equal(readsCorrections('person.birth?.correctedCountry'), true)
  assert.equal(readsCorrections('const { correctedCountry: code } = event'), true)
  assert.equal(readsCorrections('// not `correctedCountry`: ask `eventPlace`'), false)
})
