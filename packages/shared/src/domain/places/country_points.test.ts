import assert from 'node:assert/strict'
import { test } from 'node:test'
import { COUNTRY_CODES } from './country_codes.ts'
import { COUNTRY_POINTS } from './country_points.ts'
import { greatCircleDistance } from './great_circle_distance.ts'

test('test_every_country_code_the_places_module_knows_has_a_point_on_the_map', () => {
  assert.deepEqual([...COUNTRY_POINTS.keys()], [...COUNTRY_CODES])
  for (const [code, { latitude, longitude }] of COUNTRY_POINTS) {
    assert.ok(Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180, code)
  }
})

/** The capital and how far, in kilometres, the middle of the country may be from it. */
const CAPITALS: [code: string, latitude: number, longitude: number, within: number][] = [
  ['MX', 19.43, -99.13, 700],
  ['ES', 40.42, -3.7, 150],
  ['PT', 38.72, -9.14, 200],
  ['FR', 48.86, 2.35, 300],
  ['GB', 51.51, -0.13, 400],
  ['IT', 41.9, 12.5, 400],
  ['DE', 52.52, 13.4, 400],
  ['MA', 34.02, -6.83, 500],
  ['IL', 31.78, 35.22, 150],
  ['AR', -34.6, -58.38, 1100],
  ['NZ', -41.29, 174.78, 600],
  ['VA', 41.9, 12.45, 20],
  ['SM', 43.94, 12.45, 20],
  ['MC', 43.73, 7.42, 20],
  ['MT', 35.9, 14.51, 30],
  ['GP', 16, -61.73, 60],
  ['GF', 4.92, -52.33, 200],
]

test('test_the_point_of_a_country_is_near_its_capital', () => {
  for (const [code, latitude, longitude, within] of CAPITALS) {
    const point = COUNTRY_POINTS.get(code)!
    const distance = greatCircleDistance(
      { lat: point.latitude, lng: point.longitude },
      { lat: latitude, lng: longitude }
    )
    assert.ok(distance <= within, `${code} is ${Math.round(distance)} km away`)
  }
})
