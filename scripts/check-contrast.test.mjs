// SPDX-License-Identifier: AGPL-3.0-only
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import {
  DECORATIVE,
  PAIRS,
  contrastProblems,
  contrastRatio,
  parseTokens,
} from './check-contrast.mjs'

const tokens = () =>
  parseTokens(readFileSync(new URL('../apps/web/src/tokens.css', import.meta.url), 'utf8'))

test('test_contrast_ratio_matches_the_wcag_reference_values', () => {
  assert.equal(contrastRatio('#000000', '#ffffff'), 21)
  assert.equal(contrastRatio('#ffffff', '#ffffff'), 1)
  assert.equal(contrastRatio('#777777', '#ffffff').toFixed(2), '4.48')
})

test('test_every_token_pair_has_enough_contrast_in_both_themes', () => {
  assert.deepEqual(contrastProblems(tokens()), [])
})

test('test_every_colour_token_is_checked_or_declared_decorative', () => {
  const checked = new Set([
    ...PAIRS.flatMap(([name, grounds]) => [name, ...grounds]),
    ...DECORATIVE,
  ])

  assert.ok(tokens().size > 0)
  assert.deepEqual([...tokens().keys()].sort(), [...checked].sort())
})

test('test_a_low_contrast_token_is_reported_with_its_theme', () => {
  const weak = tokens().set('ink-2', { light: '#d0d0d0', dark: '#b4b6ba' })

  assert.match(contrastProblems(weak)[0], /^light: --ink-2 on --surface-0/)
})
