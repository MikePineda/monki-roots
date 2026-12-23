import assert from 'node:assert/strict'
import { test } from 'node:test'
import { COUNTRY_CODES } from './country_codes.ts'
import { COUNTRY_CODE_BY_NUMBER } from './country_numbers.ts'

test('test_every_country_has_one_number_of_three_digits', () => {
  assert.deepEqual([...COUNTRY_CODE_BY_NUMBER.values()].sort(), [...COUNTRY_CODES].sort())
  for (const number of COUNTRY_CODE_BY_NUMBER.keys()) assert.match(number, /^\d{3}$/)
})

test('test_well_known_numbers_lead_to_their_country', () => {
  const known = {
    '004': 'AF',
    '010': 'AQ',
    '056': 'BE',
    '076': 'BR',
    '250': 'FR',
    '254': 'GF',
    '276': 'DE',
    '484': 'MX',
    '581': 'UM',
    '674': 'SM',
    '724': 'ES',
    '826': 'GB',
    '840': 'US',
    '894': 'ZM',
  }
  for (const [number, code] of Object.entries(known)) {
    assert.equal(COUNTRY_CODE_BY_NUMBER.get(number), code, number)
  }
})
