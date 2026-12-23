// SPDX-License-Identifier: AGPL-3.0-only
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { gzipSync } from 'node:zlib'
import { COUNTRY_CODES } from '../packages/shared/src/domain/places/country_codes.ts'
import { WORLD_FILE, worldFile } from './build-world-map.mjs'

const file = readFileSync(WORLD_FILE, 'utf8')
const world = JSON.parse(file)
const country = (code) => world.countries.find((one) => one.code === code)

test('test_committed_world_map_is_the_generated_one', () => {
  assert.ok(file === worldFile(), 'run node scripts/build-world-map.mjs')
})

test('test_every_country_code_the_places_module_knows_has_a_point_on_the_map', () => {
  assert.deepEqual(
    world.countries.map(({ code }) => code),
    [...COUNTRY_CODES]
  )
  for (const { code, point } of world.countries) {
    const [x, y] = point
    assert.ok(x > 0 && x < world.width && y > 0 && y < world.height, code)
  }
})

test('test_the_world_map_is_light_even_without_compression', () => {
  assert.ok(Buffer.byteLength(file) < 220_000, `${Buffer.byteLength(file)} bytes`)
  assert.ok(gzipSync(file).length < 80_000)
})

test('test_the_box_of_a_country_leaves_out_its_land_overseas', () => {
  for (const code of ['FR', 'ES', 'PT', 'NO', 'NL']) {
    const [left, top, right, bottom] = country(code).box
    assert.ok(right - left < 600 && bottom - top < 600, `${code} ${country(code).box}`)
  }
})

test('test_the_box_of_a_country_stops_at_the_date_line', () => {
  assert.ok(country('RU').box[0] > world.width / 2)
})

test('test_land_with_a_code_of_its_own_is_not_drawn_as_another_country', () => {
  for (const code of ['GF', 'GP', 'MQ', 'RE', 'YT', 'SJ']) assert.ok(country(code).path, code)
  const starts = [...country('FR').path.matchAll(/M(\d+)/g)].map(([, x]) => Number(x))
  assert.ok(starts.every((x) => Math.abs(x - country('FR').point[0]) < 600))
})

test('test_the_smallest_countries_have_a_point_when_they_have_no_shape', () => {
  assert.equal(country('VA').path, undefined)
  assert.equal(country('VA').point.length, 2)
})
