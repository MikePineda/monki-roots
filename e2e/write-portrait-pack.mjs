// SPDX-License-Identifier: AGPL-3.0-only
//
// Writes the portrait pack of an invented family for `node ace tree:portraits`:
//   node write-portrait-pack.mjs <tree document> <file>
//
// Every second person has one, the root among them, who is living: the server must
// not show it. The images are stripes and rings, always the same: no face from anywhere.
import { readFileSync, writeFileSync } from 'node:fs'
import { portraitPack } from '../apps/api/tests/support/tar_archive.ts'
import { patternedWebp } from './patterned-webp.mjs'

const INKS = [
  [81, 70, 58],
  [31, 85, 150],
  [30, 101, 52],
  [112, 84, 62],
]
const PAPER = [232, 224, 205]

function pattern(at) {
  const step = 12 + (at % 5) * 4
  const ink = INKS[at % INKS.length]
  const rings = (x, y) => Math.floor(Math.hypot(x - 120, y - 130) / step) % 2 === 0
  const stripes = (x, y) => Math.floor((x + y * ((at % 3) - 1)) / step) % 2 === 0
  // Some are not 4:5: the frame crops them.
  const height = at % 4 === 1 ? 240 : 300
  return patternedWebp({
    ...{ width: 240, height, ink, paper: PAPER },
    isInk: at % 2 === 0 ? rings : stripes,
  })
}

const [document, file] = process.argv.slice(2)
const { persons } = JSON.parse(readFileSync(document, 'utf8'))
const chosen = persons.filter((_, at) => at % 2 === 0)
writeFileSync(file, portraitPack(Object.fromEntries(chosen.map(({ id }, at) => [id, pattern(at)]))))
