// SPDX-License-Identifier: AGPL-3.0-only
//
// Writes the export document of a second invented family, where every name looks
// like a blank of a catalog text, and prints the id of its root person:
//   node write-braces-document.mjs <file>
import { writeFileSync } from 'node:fs'
import { syntheticImportDocument, syntheticTree } from '@monkiroots/shared/testing'

const tree = syntheticTree({ seed: 2, personCount: 60, depth: 6, rootBirthYear: 1990 })
const MARKS = ['{{name}}', '{{ more.close }}', '{{count}}{{']
for (const [at, person] of tree.persons.entries()) {
  person.givenName += MARKS[at % MARKS.length]
  person.displayName = `${person.givenName} ${person.surname}`
}
// A country, so the map has something to draw.
for (const place of tree.places) place.name += ', México'
writeFileSync(process.argv[2], JSON.stringify(syntheticImportDocument(tree)))
console.log(tree.rootPersonId)
