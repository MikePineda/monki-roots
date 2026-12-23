// SPDX-License-Identifier: AGPL-3.0-only
//
// Writes the export document of an invented family for `node ace tree:import`
// and prints the id of its root person, for `node ace tree:create`:
//   node write-tree-document.mjs <file>
//
// No two grandparents reach the same generation and the oldest line goes back
// before the common era, so the cover has something to say in every part.
import { writeFileSync } from 'node:fs'
import { syntheticImportDocument, syntheticTree } from '@monkiroots/shared/testing'

const tree = syntheticTree({
  seed: 1,
  personCount: 420,
  depth: 11,
  spineLength: 76,
  collapseRate: 0,
  rootBirthYear: 1990,
  // Surnames change down the lines, are written in several ways and are missing here and there.
  twoSurnames: true,
  // A kingdom of the year 500 that the export takes for a town of Brazil.
  placeOutOfItsTime: true,
})
// The import reads the country from the text of a place; some say none, and some are a guess.
const COUNTRIES = ['México', 'México', 'España', null]
// For the map: other continents, a microstate, an island, a country nobody is sure of, and a place too broad.
const ELSEWHERE = {
  3: (town) => `${town}, Marruecos`,
  7: () => 'Ciudad del Vaticano',
  11: (town) => `cerca de ${town}, Francia`,
  15: () => 'Imperio Romano',
  18: (town) => `${town}, Malta`,
}
for (const [at, place] of tree.places.entries()) {
  // It says where it is already.
  if (place.standardName !== null) continue
  const country = COUNTRIES[at % COUNTRIES.length]
  const elsewhere = ELSEWHERE[at]
  if (elsewhere) place.name = elsewhere(place.name)
  else if (country) place.name = `${at % 5 === 1 ? 'cerca de ' : ''}${place.name}, ${country}`
}
writeFileSync(process.argv[2], JSON.stringify(syntheticImportDocument(tree)))
console.log(tree.rootPersonId)
