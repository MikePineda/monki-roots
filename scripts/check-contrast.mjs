#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-only
//
// Contrast gate for the colour tokens (WCAG 2.x). Reads the
// `--name: light-dark(#light, #dark);` declarations of
// apps/web/src/tokens.css and checks every pair below in both themes:
// 4.5:1 for text, 3:1 for control borders, the focus ring and data marks,
// 2:1 for the century ramp, whose oldest step fades towards the page on
// purpose (docs/design/palette-validation.txt).
//
// Usage: node scripts/check-contrast.mjs [tokens.css]
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const TOKENS_FILE = fileURLToPath(new URL('../apps/web/src/tokens.css', import.meta.url))
const SURFACES = ['surface-0', 'surface-1', 'surface-2']
/** Everything text can sit on: the surfaces and the wash of a selected row. */
const TEXT_GROUNDS = [...SURFACES, 'accent-soft']
/** A data mark is drawn on the page or on the raised sheet. */
const MARK_GROUNDS = ['surface-0', 'surface-1']

/** [foreground token, background tokens, minimum ratio] */
export const PAIRS = [
  ...['ink-1', 'ink-2', 'ink-3', 'accent', 'accent-hover', 'accent-pressed'].map((ink) => [
    ink,
    TEXT_GROUNDS,
    4.5,
  ]),
  ['on-accent', ['accent-fill', 'accent-fill-hover', 'accent-fill-pressed'], 4.5],
  // Text on the sectors of the fan (shared/ui/fan/fan-tones.ts).
  ['ink-1', ['century-1', 'century-2'], 4.5],
  ['on-ramp-3', ['century-3'], 4.5],
  ['surface-1', ['century-4', 'century-5', 'century-6', 'ink-1', 'ink-2'], 4.5],
  // The casing of the lines of rt-world-map, where ink alone is lost on the shades.
  ['surface-0', ['century-3', 'century-4', 'century-6'], 3],
  ['hairline-strong', SURFACES, 3],
  ['focus', TEXT_GROUNDS, 3],
  ['accent-fill', MARK_GROUNDS, 3],
  ...[1, 2, 3, 4].map((branch) => [`branch-${branch}`, SURFACES, 3]),
  ...[1, 2, 3, 4, 5].map((country) => [`country-${country}`, MARK_GROUNDS, 3]),
  ...[1, 2, 3, 4, 5, 6].map((century) => [`century-${century}`, MARK_GROUNDS, 2]),
]

/** Decoration, never the sole edge of a control (docs/design/DESIGN.md): no minimum. */
export const DECORATIVE = ['hairline']

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const c = parseInt(hex.slice(at, at + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** WCAG contrast ratio of two `#rrggbb` colours, 1 to 21. */
export function contrastRatio(a, b) {
  const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y)
  return (light + 0.05) / (dark + 0.05)
}

/** Map of token name to `{ light, dark }`. */
export function parseTokens(css) {
  const declaration = /--([\w-]+):\s*light-dark\(\s*(#[0-9a-f]{6})\s*,\s*(#[0-9a-f]{6})\s*\)/gi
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
  return PAIRS.flatMap(([name, backgrounds, minimum]) =>
    backgrounds.flatMap((background) =>
      ['light', 'dark'].flatMap((theme) => {
        const ratio = contrastRatio(read(name)[theme], read(background)[theme])
        return ratio < minimum
          ? [`${theme}: --${name} on --${background} is ${ratio.toFixed(2)}:1, needs ${minimum}:1`]
          : []
      })
    )
  )
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const problems = contrastProblems(
    parseTokens(readFileSync(process.argv[2] ?? TOKENS_FILE, 'utf8'))
  )
  console.log(problems.length === 0 ? 'check-contrast: ok' : problems.join('\n'))
  process.exitCode = problems.length === 0 ? 0 : 1
}
