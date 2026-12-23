import assert from 'node:assert/strict'
import { test } from 'node:test'
import { COUNTRY_CODES } from '../places/country_codes.ts'
import { isOutOfItsTime } from './out_of_its_time.ts'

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
    assert.equal(isOutOfItsTime(code, firstYear - 1), true)
    assert.equal(isOutOfItsTime(code, firstYear), false)
  })
}

test('test_every_other_land_is_right_at_any_year', () => {
  const judged = new Set(LANDS.map(({ code }) => code))
  const others = COUNTRY_CODES.filter((code) => !judged.has(code))

  assert.equal(others.length, COUNTRY_CODES.length - LANDS.length)
  for (const code of others) assert.equal(isOutOfItsTime(code, -3000), false, code)
})

test('test_the_norse_settlers_of_greenland_are_in_their_time', () => {
  assert.equal(isOutOfItsTime('GL', 985), false)
})

test('test_an_event_without_a_year_or_a_country_is_not_judged', () => {
  assert.equal(isOutOfItsTime('BR', null), false)
  assert.equal(isOutOfItsTime(null, 500), false)
})

test('test_a_year_before_the_common_era_is_judged_like_any_other', () => {
  assert.equal(isOutOfItsTime('BR', -50), true)
  assert.equal(isOutOfItsTime('IT', -50), false)
})

test('test_the_case_of_the_code_does_not_matter', () => {
  assert.equal(isOutOfItsTime('br', 500), true)
})
