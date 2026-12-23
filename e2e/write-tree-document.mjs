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
})
writeFileSync(process.argv[2], JSON.stringify(syntheticImportDocument(tree)))
console.log(tree.rootPersonId)
