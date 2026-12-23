import assert from 'node:assert/strict'
import { test } from 'node:test'
import { greatCircleDistance } from './great_circle_distance.ts'

const HALF_THE_EARTH = Math.PI * 6371
const at = (lat: number, lng: number) => ({ lat, lng })

test('test_the_distance_follows_the_surface', () => {
  assert.equal(greatCircleDistance(at(10, 20), at(10, 20)), 0)
  assert.ok(Math.abs(greatCircleDistance(at(0, 0), at(0, 90)) - HALF_THE_EARTH / 2) < 1)
  assert.ok(Math.abs(greatCircleDistance(at(90, 0), at(-90, 50)) - HALF_THE_EARTH) < 1)
})

test('test_the_shorter_way_crosses_the_date_line', () => {
  assert.ok(greatCircleDistance(at(0, 179), at(0, -179)) < 300)
})
