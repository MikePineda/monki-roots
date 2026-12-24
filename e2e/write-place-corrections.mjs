// SPDX-License-Identifier: AGPL-3.0-only
//
// Writes the corrections of the places of the invented family for
// `node ace tree:places` (see write-tree-document.mjs):
//   node write-place-corrections.mjs <file>
import { writeFileSync } from 'node:fs'

const corrections = [
  // Written in Spain, and whoever keeps the tree says that in the 1900s it was Malta.
  { place: 'Vexmouth 11, España', standard: null, centuries: [20], country: 'MT' },
]
writeFileSync(process.argv[2], JSON.stringify({ version: 1, corrections }))
