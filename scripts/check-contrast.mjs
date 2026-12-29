#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-only
//
// Contrast gate for the colour tokens (WCAG 2.x). Reads the
// `--name: light-dark(#light, #dark);` declarations of
// apps/web/src/tokens.css and checks every pair below in both themes:
// 4.5:1 for text, 3:1 for control borders, the focus ring and data marks,
// 2:1 for the century ramp, whose oldest step fades towards the page on
// purpose (docs/design/palette-validation.txt). The veil is see-through, so
// it is measured as what it leaves of the page under it.
//
// Usage: node scripts/check-contrast.mjs [tokens.css]
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const TOKENS_FILE = fileURLToPath(new URL('../apps/web/src/tokens.css', import.meta.url))
const SURFACES = ['surface-0', 'surface-1', 'surface-2']
/** Everything text can sit on: the surfaces and the wash of a selected row. */
const TEXT_GROUNDS = [...SURFACES, 'accent-soft']
/** A data mark is drawn on the page or on a card. */
const MARK_GROUNDS = ['surface-0', 'surface-1']
const BRANCHES = [1, 2, 3, 4]
/** The tint of each grandparent branch: behind initials, a relation, a choice of branch. */
const TINTS = BRANCHES.map((branch) => `branch-${branch}-soft`)

/** [foreground token, background tokens, minimum ratio] */
export const PAIRS = [
  ...['ink-1', 'ink-2', 'ink-3', 'accent', 'accent-hover', 'accent-pressed'].map((ink) => [
    ink,
    TEXT_GROUNDS,
    4.5,
  ]),
  ['on-accent', ['accent-fill', 'accent-fill-hover', 'accent-fill-pressed'], 4.5],
  // The warm wash carries a calm note, a caption and a link ("Otro dato").
  ...['ink-1', 'ink-2', 'ink-3', 'accent', 'accent-hover', 'accent-pressed'].map((ink) => [
    ink,
    ['warm-soft'],
    4.5,
  ]),
  // A tint carries a name and its second line. No component puts a caption on one, and
  // `ink-3` is checked all the same: "AA on every surface and wash" has no list of exceptions.
  ...['ink-1', 'ink-2', 'ink-3'].map((ink) => [ink, TINTS, 4.5]),
  // The marker of a branch on its own tint.
  ...BRANCHES.map((branch) => [`branch-${branch}`, [`branch-${branch}-soft`], 3]),
  // The chosen pill: paper on ink.
  ['surface-0', ['ink-1'], 4.5],
  // Text on the sectors of the fan (shared/ui/fan/fan-tones.ts).
  ['ink-1', ['century-1', 'century-2'], 4.5],
  ['on-ramp-3', ['century-3'], 4.5],
  ['surface-1', ['century-4', 'century-5', 'century-6', 'ink-1', 'ink-2'], 4.5],
  // The casing of the lines of rt-world-map, where ink alone is lost on the shades.
  ['surface-0', ['century-3', 'century-4', 'century-6'], 3],
  ['hairline-strong', SURFACES, 3],
  ['focus', TEXT_GROUNDS, 3],
  ['accent-fill', MARK_GROUNDS, 3],
  ...BRANCHES.map((branch) => [`branch-${branch}`, SURFACES, 3]),
  ...[1, 2, 3, 4, 5].map((country) => [`country-${country}`, MARK_GROUNDS, 3]),
  ...[1, 2, 3, 4, 5, 6].map((century) => [`century-${century}`, MARK_GROUNDS, 2]),
  // A filled country beside the land of the map, which is a card by day and the page by night.
  ['century-3', ['surface-1'], 3],
  ['century-4', ['surface-0'], 3],
]

/**
 * [veil, what stands against the veiled page, what the veil covers, minimum ratio]
 *
 * Nothing is written on the veil. Whatever covers the page has two ways to be told from it,
 * and the better one counts: a sheet its paper or its edge, the lit piece of the tour its
 * paper halo or its accent ring.
 */
export const VEILED = [
  ['scrim', ['surface-0', 'hairline-strong'], MARK_GROUNDS, 3],
  ['scrim', ['surface-0', 'accent'], MARK_GROUNDS, 3],
]

/** Decoration, never the sole edge of a control (docs/design/DESIGN.md): no minimum. */
export const DECORATIVE = ['hairline']

const THEMES = ['light', 'dark']

const channels = (hex) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16))

function luminance(hex) {
  if (hex.length !== 7) throw new Error(`${hex} is see-through: compare what it leaves of a ground`)
  const [r, g, b] = channels(hex).map((channel) => {
    const c = channel / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** WCAG contrast ratio of two `#rrggbb` colours, 1 to 21. */
export function contrastRatio(a, b) {
  const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y)
  return (light + 0.05) / (dark + 0.05)
}

/** What a see-through `#rrggbbaa` leaves of the `#rrggbb` under it, as `#rrggbb`. */
export function veiled(veil, ground) {
  const alpha = parseInt(veil.slice(7, 9), 16) / 255
  const under = channels(ground)
  return `#${channels(veil)
    .map((channel, at) => Math.round(channel * alpha + under[at] * (1 - alpha)))
    .map((channel) => channel.toString(16).padStart(2, '0'))
    .join('')}`
}

/** Map of token name to `{ light, dark }`: `#rrggbb`, or `#rrggbbaa` for the veil. */
export function parseTokens(css) {
  const colour = '(#[0-9a-f]{6}(?:[0-9a-f]{2})?)'
  const declaration = new RegExp(
    `--([\\w-]+):\\s*light-dark\\(\\s*${colour}\\s*,\\s*${colour}\\s*\\)`,
    'gi'
  )
  return new Map(
    [...css.matchAll(declaration)].map(([, name, light, dark]) => [name, { light, dark }])
  )
}

/** One line per pair below its minimum. Throws when a token is missing. */
export function contrastProblems(tokens) {
  const read = (name) => {
    const token = tokens.get(name)
    if (!token) throw new Error(`token --${name} not found`)
    return token
  }
  const pairs = PAIRS.flatMap(([name, backgrounds, minimum]) =>
    backgrounds.flatMap((background) =>
      THEMES.flatMap((theme) => {
        const ratio = contrastRatio(read(name)[theme], read(background)[theme])
        return ratio < minimum
          ? [`${theme}: --${name} on --${background} is ${ratio.toFixed(2)}:1, needs ${minimum}:1`]
          : []
      })
    )
  )
  const veils = VEILED.flatMap(([veil, marks, grounds, minimum]) =>
    grounds.flatMap((ground) =>
      THEMES.flatMap((theme) => {
        const page = veiled(read(veil)[theme], read(ground)[theme])
        const ratio = Math.max(...marks.map((mark) => contrastRatio(read(mark)[theme], page)))
        const names = marks.map((mark) => `--${mark}`).join(', ')
        return ratio < minimum
          ? [
              `${theme}: the best of ${names} on --${veil} over --${ground} is ${ratio.toFixed(2)}:1, needs ${minimum}:1`,
            ]
          : []
      })
    )
  )
  return [...pairs, ...veils]
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const problems = contrastProblems(
    parseTokens(readFileSync(process.argv[2] ?? TOKENS_FILE, 'utf8'))
  )
  console.log(problems.length === 0 ? 'check-contrast: ok' : problems.join('\n'))
  process.exitCode = problems.length === 0 ? 0 : 1
}
