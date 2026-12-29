// SPDX-License-Identifier: AGPL-3.0-only
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import {
  DECORATIVE,
  PAIRS,
  VEILED,
  contrastProblems,
  contrastRatio,
  parseTokens,
  veiled,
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
    ...VEILED.flatMap(([veil, marks, grounds]) => [veil, ...marks, ...grounds]),
    ...DECORATIVE,
  ])

  assert.ok(tokens().size > 0)
  assert.deepEqual([...tokens().keys()].sort(), [...checked].sort())
})

test('test_a_low_contrast_token_is_reported_with_its_theme', () => {
  const weak = tokens().set('ink-2', { light: '#d0d0d0', dark: '#b4b6ba' })

  assert.match(contrastProblems(weak)[0], /^light: --ink-2 on --surface-0/)
})

const ratio = (name, ground, theme) =>
  contrastRatio(tokens().get(name)[theme], tokens().get(ground)[theme]).toFixed(2)
const lowest = (names, grounds, theme) =>
  Math.min(...names.flatMap((name) => grounds.map((ground) => ratio(name, ground, theme)))).toFixed(
    2
  )
const TINTS = [1, 2, 3, 4].map((branch) => `branch-${branch}-soft`)

test('test_the_six_new_colours_have_both_themes', () => {
  for (const name of [...TINTS, 'warm-soft', 'scrim']) {
    assert.ok(tokens().has(name), name)
  }
  assert.deepEqual(tokens().get('scrim'), { light: '#221c1599', dark: '#05070ab3' })
})

// The numbers of the validation table of docs/design/DESIGN.md, light and dark.
test('test_text_on_a_wash_has_the_contrast_the_design_table_says', () => {
  const table = [
    [['ink-1'], TINTS, '12.53', '10.08'],
    [['ink-2'], TINTS, '6.82', '6.69'],
    [['ink-3'], TINTS, '5.05', '4.55'],
    [['ink-1'], ['warm-soft'], '12.70', '10.74'],
    [['ink-2'], ['warm-soft'], '6.92', '7.13'],
    [['ink-3'], ['warm-soft'], '5.12', '4.85'],
    [['accent'], ['warm-soft'], '5.63', '5.29'],
    [['branch-2'], ['branch-2-soft'], '3.13', '4.31'],
    [['branch-4'], ['branch-4-soft'], '3.30', '3.15'],
    [['surface-0'], ['ink-1'], '14.45', '15.02'],
    [['century-3'], ['surface-1'], '4.59', '3.89'],
  ]

  for (const [names, grounds, light, dark] of table) {
    assert.deepEqual(
      [lowest(names, grounds, 'light'), lowest(names, grounds, 'dark')],
      [light, dark],
      `${names} on ${grounds}`
    )
  }
})

test('test_every_new_pair_is_part_of_the_gate', () => {
  const gate = new Set(
    PAIRS.flatMap(([name, grounds, minimum]) =>
      grounds.map((ground) => `${name} on ${ground} at ${minimum}`)
    )
  )
  const expected = [
    ...TINTS.flatMap((tint) =>
      ['ink-1', 'ink-2', 'ink-3'].map((ink) => `${ink} on ${tint} at 4.5`)
    ),
    ...[1, 2, 3, 4].map((branch) => `branch-${branch} on branch-${branch}-soft at 3`),
    ...['ink-1', 'ink-2', 'ink-3', 'accent'].map((ink) => `${ink} on warm-soft at 4.5`),
    'surface-0 on ink-1 at 4.5',
    'century-3 on surface-1 at 3',
    'century-4 on surface-0 at 3',
  ]

  assert.deepEqual(
    expected.filter((pair) => !gate.has(pair)),
    []
  )
})

test('test_a_wash_too_pale_for_its_text_is_reported', () => {
  const weak = tokens().set('warm-soft', { light: '#6b5d3a', dark: '#3a301c' })

  assert.match(contrastProblems(weak).join('\n'), /^light: --ink-1 on --warm-soft/m)
})

test('test_the_veil_is_measured_as_what_it_leaves_of_the_page', () => {
  assert.equal(veiled('#221c1599', '#f3eddf'), '#767066')
  assert.equal(veiled('#05070ab3', '#1b212a'), '#0c0f14')
  assert.equal(veiled('#00000000', '#fbf7ec'), '#fbf7ec')
  assert.equal(veiled('#000000ff', '#fbf7ec'), '#000000')
})

// A sheet is told from the veiled page by its paper by day and by its edge by night; the
// lit piece of the tour by its paper halo by day and by its accent ring by night.
test('test_a_sheet_and_the_tour_ring_stand_out_from_the_veiled_page', () => {
  assert.deepEqual(
    VEILED.map(([veil, marks, grounds, minimum]) => [veil, marks, grounds, minimum]),
    [
      ['scrim', ['surface-0', 'hairline-strong'], ['surface-0', 'surface-1'], 3],
      ['scrim', ['surface-0', 'accent'], ['surface-0', 'surface-1'], 3],
    ]
  )
  const best = (marks, theme) =>
    Math.min(
      ...['surface-0', 'surface-1'].map((ground) => {
        const page = veiled(tokens().get('scrim')[theme], tokens().get(ground)[theme])
        return Math.max(...marks.map((mark) => contrastRatio(tokens().get(mark)[theme], page)))
      })
    ).toFixed(2)

  assert.deepEqual([best(VEILED[0][1], 'light'), best(VEILED[0][1], 'dark')], ['3.98', '5.10'])
  assert.deepEqual([best(VEILED[1][1], 'light'), best(VEILED[1][1], 'dark')], ['3.98', '7.83'])
})

// At half strength the paper of a sheet is too near the veiled card, and its edge nearer still.
test('test_a_veil_too_thin_to_set_a_sheet_apart_is_reported_with_its_theme', () => {
  const thin = tokens().set('scrim', { light: '#221c1580', dark: '#05070ab3' })

  assert.deepEqual(contrastProblems(thin), [
    'light: the best of --surface-0, --hairline-strong on --scrim over --surface-1 is 2.98:1, needs 3:1',
    'light: the best of --surface-0, --accent on --scrim over --surface-1 is 2.98:1, needs 3:1',
  ])
})

test('test_a_see_through_colour_is_never_compared_as_it_is', () => {
  assert.throws(() => contrastRatio('#221c1599', '#f3eddf'), /see-through/)
})
