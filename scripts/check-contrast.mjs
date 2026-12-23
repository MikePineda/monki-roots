#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-only
//
// Contrast gate for the colour tokens (WCAG 2.x). Reads the
// `--name: light-dark(#light, #dark);` declarations of
// apps/web/src/tokens.css and checks every pair below in both themes:
// 4.5:1 for text, 3:1 for control borders and the focus ring.
//
// Usage: node scripts/check-contrast.mjs [tokens.css]
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const TOKENS_FILE = fileURLToPath(new URL('../apps/web/src/tokens.css', import.meta.url))
const SURFACES = ['surface-0', 'surface-1', 'surface-2']

/** [foreground token, background tokens, minimum ratio] */
const PAIRS = [
  ['ink-1', SURFACES, 4.5],
  ['ink-2', SURFACES, 4.5],
  ['status-critical', SURFACES, 4.5],
  ['accent-ink', ['accent'], 4.5],
  ['line-strong', SURFACES, 3],
  ['accent', SURFACES, 3],
  ['focus', SURFACES, 3],
]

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
