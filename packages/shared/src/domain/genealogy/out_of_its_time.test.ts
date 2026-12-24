import assert from 'node:assert/strict'
import { test } from 'node:test'
import { COUNTRY_CODES } from '../places/country_codes.ts'
import { isOutOfItsTime } from './out_of_its_time.ts'

const NOWHERE = { countryCode: null, lat: null, lng: null }
const dated = (
  year: number | null,
  formal: string | null = null,
  original: string | null = null
) => ({
  ...{ year, formal, original, placeId: null },
})
const isOutOf = (countryCode: string | null, year: number | null) =>
  isOutOfItsTime({ ...NOWHERE, countryCode }, dated(year))

/** By name, so that a code left out of the rule is noticed. */
const AMERICAN_LANDS = [
  ...['Bermuda BM', 'Canada CA', 'Saint Pierre and Miquelon PM', 'United States US'],
  ...['Belize BZ', 'Costa Rica CR', 'El Salvador SV', 'Guatemala GT', 'Honduras HN'],
  ...['Mexico MX', 'Nicaragua NI', 'Panama PA'],
  ...['Anguilla AI', 'Antigua and Barbuda AG', 'Aruba AW', 'Bahamas BS', 'Barbados BB'],
  ...['Bonaire, Sint Eustatius and Saba BQ', 'British Virgin Islands VG', 'Cayman Islands KY'],
  ...['Cuba CU', 'Curaçao CW', 'Dominica DM', 'Dominican Republic DO', 'Grenada GD'],
  ...['Guadeloupe GP', 'Haiti HT', 'Jamaica JM', 'Martinique MQ', 'Montserrat MS'],
  ...['Puerto Rico PR', 'Saint Barthélemy BL', 'Saint Kitts and Nevis KN', 'Saint Lucia LC'],
  ...['Saint Martin MF', 'Saint Vincent VC', 'Sint Maarten SX', 'Trinidad and Tobago TT'],
  ...['Turks and Caicos TC', 'US Virgin Islands VI'],
  ...['Argentina AR', 'Bolivia BO', 'Bouvet Island BV', 'Brazil BR', 'Chile CL', 'Colombia CO'],
  ...['Ecuador EC', 'Falkland Islands FK', 'French Guiana GF', 'Guyana GY', 'Paraguay PY'],
  ...['Peru PE', 'South Georgia GS', 'Suriname SR', 'Uruguay UY', 'Venezuela VE'],
].map((land) => ({ land, code: land.slice(-2), firstYear: 1492 }))

const LANDS = [
  ...AMERICAN_LANDS,
  { land: 'Australia', code: 'AU', firstYear: 1606 },
  { land: 'New Zealand', code: 'NZ', firstYear: 1642 },
]

for (const { land, code, firstYear } of LANDS) {
  test(`test_nobody_is_placed_in_${land}_before_${firstYear}`, () => {
    assert.equal(isOutOf(code, firstYear - 1), true)
    assert.equal(isOutOf(code, firstYear), false)
  })
}

test('test_every_other_land_is_right_at_any_year', () => {
  const judged = new Set(LANDS.map(({ code }) => code))
  const others = COUNTRY_CODES.filter((code) => !judged.has(code))

  assert.equal(others.length, COUNTRY_CODES.length - LANDS.length)
  for (const code of others) assert.equal(isOutOf(code, -3000), false, code)
})

test('test_the_norse_settlers_of_greenland_are_in_their_time', () => {
  assert.equal(isOutOf('GL', 985), false)
})

test('test_an_event_without_a_year_or_a_country_is_not_judged', () => {
  assert.equal(isOutOf('BR', null), false)
  assert.equal(isOutOf(null, 500), false)
})

test('test_a_year_before_the_common_era_is_judged_like_any_other', () => {
  assert.equal(isOutOf('BR', -50), true)
  assert.equal(isOutOf('IT', -50), false)
})

test('test_the_case_of_the_code_does_not_matter', () => {
  assert.equal(isOutOf('br', 500), true)
})

test('test_a_place_without_a_country_is_judged_by_its_point', () => {
  const brazil = { ...NOWHERE, lat: -10, lng: -50 }
  assert.equal(isOutOfItsTime(brazil, dated(1491)), true)
  assert.equal(isOutOfItsTime(brazil, dated(1492)), false)
  assert.equal(isOutOfItsTime({ ...NOWHERE, lat: -42.9, lng: 147.3 }, dated(1605)), true)
  assert.equal(isOutOfItsTime({ ...NOWHERE, lat: -36.9, lng: 174.8 }, dated(1641)), true)
  assert.equal(isOutOfItsTime({ ...NOWHERE, lat: 37.7, lng: -25.7 }, dated(500)), false)
  assert.equal(isOutOfItsTime({ ...NOWHERE, lat: -10 }, dated(500)), false)
})

test('test_the_country_decides_when_there_is_one', () => {
  assert.equal(isOutOfItsTime({ countryCode: 'IT', lat: -10, lng: -50 }, dated(500)), false)
  assert.equal(isOutOfItsTime({ countryCode: 'BR', lat: 42, lng: 12 }, dated(500)), true)
})

const UNCERTAIN: [year: number, formal: string | null, original: string | null, isOut: boolean][] =
  [
    [1400, '+1400/+1491', null, true],
    [1480, '+1480/+1492', null, false],
    [1480, '+1480/+1520', null, false],
    [1481, 'A+1481', null, true],
    [1482, 'A+1482', null, false],
    [1371, '+1371/', null, true],
    [1372, '+1372/', null, false],
    [1481, null, 'abt 1481', true],
    [1482, null, 'abt 1482', false],
    [1400, null, 'between 1400 and 1481', true],
    [1400, null, 'between 1400 and 1520', false],
    [1491, '+1491', null, true],
  ]

for (const [year, formal, original, isOut] of UNCERTAIN) {
  test(`test_a_doubt_in_the_date_makes_no_doubt_in_the_place: ${formal ?? original}`, () => {
    const place = { ...NOWHERE, countryCode: 'BR' }
    assert.equal(isOutOfItsTime(place, dated(year, formal, original)), isOut)
  })
}
