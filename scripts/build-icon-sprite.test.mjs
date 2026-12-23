// SPDX-License-Identifier: AGPL-3.0-only
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { NAMES_FILE, SPRITE_FILE, buildNames, buildSprite } from './build-icon-sprite.mjs'

test('test_committed_icon_sprite_is_the_generated_one', () => {
  assert.equal(readFileSync(SPRITE_FILE, 'utf8'), buildSprite())
  assert.equal(readFileSync(NAMES_FILE, 'utf8'), buildNames())
})
