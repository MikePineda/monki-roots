import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CpuBudget } from '../../testing/cpu_budget.ts'
import { AMBIGUOUS_NAMES } from './ambiguous_names.ts'
import { COUNTRY_CODES } from './country_codes.ts'
import {
  COUNTRY_NAME_LANGUAGES,
  countryNameEntries,
  countryNameIn,
  nativeCountryName,
} from './country_names.ts'
import {
  POLITIES_ACROSS_COUNTRIES,
  POLITIES_WITHIN_ONE_COUNTRY,
  POLITIES_WITHOUT_A_COUNTRY,
} from './historic_polities.ts'
import { namesIn } from './name_table.ts'
import { placeCountry } from './place_country.ts'
import type { PlaceCountry } from './place_country.ts'
import { SUBDIVISIONS } from './subdivision_names.ts'

const codeOf = (text: string) => placeCountry(text).countryCode
const UNKNOWN: PlaceCountry = {
  countryCode: null,
  precision: 'unknown',
  approximate: false,
  matched: 'none',
}

/** Text → country, how it matched and whether it is approximate. */
function assertPlaces(expected: Record<string, [string | null, string, boolean]>) {
  for (const [text, [countryCode, matched, approximate]] of Object.entries(expected)) {
    const found = placeCountry(text)
    assert.deepEqual(
      [found.countryCode, found.matched, found.approximate],
      [countryCode, matched, approximate],
      text
    )
  }
}

test('test_a_country_is_recognised_in_spanish_and_english', () => {
  assertPlaces({
    'Villa Serena, Alemania': ['DE', 'country', false],
    'Villa Serena, Germany': ['DE', 'country', false],
    'EE. UU.': ['US', 'country', false],
    'EE.UU.': ['US', 'country', false],
    'U.S.A.': ['US', 'country', false],
    'UK': ['GB', 'country', false],
    'Holland': ['NL', 'country', false],
    'The Netherlands': ['NL', 'country', false],
    'Los Estados Unidos': ['US', 'country', false],
    'República de Chile': ['CL', 'country', false],
    'Antigua and Barbuda': ['AG', 'country', false],
    'Saint Lucia': ['LC', 'country', false],
  })
})

test('test_a_state_without_its_country_maps_to_the_country', () => {
  assertPlaces({
    'Villa Serena, Jalisco': ['MX', 'subdivision', false],
    'Estado de Puebla': ['MX', 'subdivision', false],
    'Port Glimmer, Ohio': ['US', 'subdivision', false],
    'Washington, D.C.': ['US', 'subdivision', false],
    'Washington State': ['US', 'subdivision', false],
    'Nueva Escocia': ['CA', 'subdivision', false],
    'Wessex, England': ['GB', 'subdivision', false],
    'Inglaterra': ['GB', 'subdivision', false],
    'Castilla-La Mancha': ['ES', 'subdivision', false],
    'Normandy': ['FR', 'subdivision', false],
    'Lombardía': ['IT', 'subdivision', false],
    'Lower Saxony': ['DE', 'subdivision', false],
    'Alentejo': ['PT', 'subdivision', false],
    'Co. Kerry': ['IE', 'subdivision', false],
    'Gelderland': ['NL', 'subdivision', false],
    'Skåne': ['SE', 'subdivision', false],
    'Telemark': ['NO', 'subdivision', false],
    'Jutlandia': ['DK', 'subdivision', false],
  })
})

test('test_a_historic_kingdom_maps_to_a_modern_country_and_is_flagged_approximate', () => {
  assertPlaces({
    'Puerto Almendro, Nueva España': ['MX', 'historic', true],
    'Kingdom of Prussia': ['DE', 'historic', true],
    'Holy Roman Empire': ['DE', 'historic', true],
    'Flandes': ['BE', 'historic', true],
    'Kievan Rus': ['UA', 'historic', true],
    'Byzantine Empire': ['TR', 'historic', true],
    'British Colonial America': ['US', 'historic', true],
  })
})

test('test_a_historic_kingdom_within_one_country_is_not_approximate', () => {
  assertPlaces({
    'Reino de Castilla': ['ES', 'historic', false],
    'Kingdom of León': ['ES', 'historic', false],
    'Mercia': ['GB', 'historic', false],
    'Anjou': ['FR', 'historic', false],
  })
})

test('test_an_empire_spanning_many_countries_is_unknown_not_guessed', () => {
  for (const spellings of POLITIES_WITHOUT_A_COUNTRY) {
    for (const name of spellings.split('|')) assert.deepEqual(placeCountry(name), UNKNOWN, name)
  }
  assertPlaces({
    'Villa Serena, Roman Empire': [null, 'none', false],
    'Lusitania, Hispania, Roman Empire': ['PT', 'historic', true],
    'Lugdunensis, Gaul': ['FR', 'historic', true],
  })
})

test('test_hedging_words_are_ignored_and_mark_the_place_approximate', () => {
  for (const text of [
    'of Wessex',
    'De Wessex',
    'near Wessex',
    'cerca de Wessex',
    'prob. Wessex',
    'Probablemente de Wessex',
    'possibly Wessex',
    'abt Wessex',
    'Wessex?',
    '¿Wessex?',
    '(Wessex)',
    'Wessex [England]',
    'of Port Glimmer, Wessex',
    '?, Wessex',
    'unknown, Wessex',
  ]) {
    assertPlaces({ [text]: ['GB', 'historic', true] })
  }
  assertPlaces({
    // A name that begins like a doubt.
    'De Soto, Missouri': ['US', 'subdivision', false],
    ', , México': ['MX', 'country', false],
    'near Port Glimmer': [null, 'none', true],
  })
})

test('test_precision_follows_the_number_of_parts', () => {
  const precisionOf = (text: string) => placeCountry(text).precision
  assert.equal(precisionOf('España'), 'country')
  assert.equal(precisionOf(', , España'), 'country')
  assert.equal(precisionOf('?, España'), 'country')
  assert.equal(precisionOf('Galicia'), 'region')
  assert.equal(precisionOf('Wessex'), 'region')
  assert.equal(precisionOf('Villa Serena, España'), 'locality')
  assert.equal(precisionOf('Villa Serena, Comarca Alta, Wessex'), 'locality')
  assert.equal(precisionOf('Villa Serena, Comarca Alta, Reino de Bramasol'), 'unknown')
  assert.equal(precisionOf(''), 'unknown')
})

function assertPrecision(precision: string, texts: readonly string[]) {
  for (const text of texts) assert.equal(placeCountry(text).precision, precision, text)
}

test('test_a_subdivision_before_its_country_is_a_region', () => {
  assertPrecision('region', [
    'Jalisco, México',
    'Jal., México',
    'Estado de Jalisco, México',
    'of Jalisco, México',
    ', Jalisco, , México',
    'Estado de México, México',
    'Andalucía, España',
    'Inglaterra, Reino Unido',
    // Only ever a region of these countries, whatever else shares the name.
    'Galicia, España',
    'Georgia, Estados Unidos',
  ])
  assert.equal(placeCountry('Jalisco, México', { lat: 1, lng: 2 }).precision, 'point')
})

test('test_a_town_before_its_subdivision_is_a_locality', () => {
  assertPrecision('locality', [
    'Puebla, Puebla, México',
    'Puebla, Pue., México',
    'Puebla, Estado de Puebla, México',
    'Querétaro, Querétaro de Arteaga, México',
    'Zacatecas, Zac., México',
    'Madrid, Comunidad de Madrid, España',
    'New York, New York, United States',
    'Villa Serena, Jalisco, México',
    // Two parts are always a locality, also when a table knows both.
    'Vizcaya, País Vasco, España',
    'Villa Serena, Jalisco',
  ])
})

test('test_a_subdivision_that_is_also_a_town_stays_a_locality', () => {
  assertPrecision('locality', [
    'Puebla, México',
    'Oaxaca, México',
    'Ciudad de México, México',
    'Madrid, España',
    'Murcia, España',
    'Nueva York, Estados Unidos',
    'Quebec, Canadá',
    'Berlin, Germany',
    'Utrecht, Holland',
    'Cork, Ireland',
    // Ambiguous names that may be the town.
    'Durango, México',
    'La Rioja, Argentina',
    // Not a subdivision of that country.
    'Jalisco, España',
  ])
})

test('test_coordinates_make_a_point', () => {
  const at = { lat: 1, lng: 2 }
  assert.deepEqual(placeCountry('Villa Serena, España', at), {
    countryCode: 'ES',
    precision: 'point',
    approximate: false,
    matched: 'country',
  })
  for (const text of ['', 'Reino de Bramasol']) {
    assert.deepEqual(placeCountry(text, at), {
      countryCode: null,
      precision: 'point',
      approximate: false,
      matched: 'coordinates',
    })
  }
  assert.deepEqual(placeCountry('', null), UNKNOWN)
})

test('test_an_ambiguous_city_is_decided_by_its_other_parts', () => {
  assertPlaces({
    'León, Guanajuato': ['MX', 'subdivision', false],
    'León, Castilla y León': ['ES', 'subdivision', false],
    'Guanajuato, León': ['MX', 'subdivision', false],
    'Toledo, Ohio': ['US', 'subdivision', false],
    'Toledo, Castilla': ['ES', 'historic', false],
    'Mérida, Yucatán': ['MX', 'subdivision', false],
    'Mérida, Extremadura': ['ES', 'subdivision', false],
    'Villa Serena, Durango, México': ['MX', 'country', false],
    'Santiago, Chile': ['CL', 'country', false],
  })
})

test('test_an_ambiguous_city_alone_stays_unknown', () => {
  for (const name of [
    'León',
    'Córdoba',
    'Guadalajara',
    'Santiago',
    'Toledo',
    'Valencia',
    'Cartagena',
    'Mérida',
    'Durango',
    'Granada',
  ]) {
    assert.deepEqual(placeCountry(name), UNKNOWN, name)
    assert.deepEqual(placeCountry(`Villa Serena, ${name}`), UNKNOWN, name)
  }
})

test('test_georgia_is_the_state_only_when_another_part_says_so', () => {
  assertPlaces({
    'Georgia': ['GE', 'country', true],
    'Port Glimmer, Georgia': ['GE', 'country', true],
    'Georgia, United States': ['US', 'country', false],
    'Glimmer County, Georgia': ['US', 'subdivision', false],
    'Savannah, Georgia': ['US', 'subdivision', false],
    'State of Georgia': ['US', 'subdivision', false],
    'Tbilisi, Géorgie': ['GE', 'country', false],
  })
})

test('test_a_name_followed_by_an_unknown_one_is_approximate', () => {
  assertPlaces({
    'Villa Serena, Jalisco, Comarca Alta': ['MX', 'subdivision', true],
    // Too common as the name of a town to stand for the island.
    'Guadalupe, Comarca Alta': [null, 'none', false],
    'Guadalupe': ['GP', 'country', true],
  })
})

test('test_text_in_any_case_with_or_without_accents_matches', () => {
  for (const text of ['Michoacán', 'MICHOACAN', 'michoacan', ' Michoaca\u0301n. ']) {
    assert.equal(codeOf(`Villa Serena, ${text}`), 'MX', text)
  }
  assert.equal(codeOf('OSTFOLD'), 'NO')
  assert.equal(codeOf('Preußen'), codeOf('PREUSSEN'))
  assert.equal(codeOf("provence-alpes-cote d'azur"), 'FR')
})

test('test_every_iso_country_resolves_from_its_own_name_in_each_language', () => {
  assert.equal(new Set(COUNTRY_CODES).size, 249)
  let native = 0
  for (const code of COUNTRY_CODES) {
    for (const language of COUNTRY_NAME_LANGUAGES) {
      const name = countryNameIn(language, code)
      assert.ok(name !== null, `${code} has no name in ${language}`)
      // The one name that `ambiguous_names.ts` takes from its country.
      if (code === 'GD' && name === 'Granada') continue
      assert.equal(codeOf(name), code, `${name} (${language})`)
      assert.equal(codeOf(name.toUpperCase()), code, `${name} (${language}, capitals)`)
    }
    const name = nativeCountryName(code)
    if (name === null) continue
    native++
    assert.equal(codeOf(name), code, `${name} (native)`)
  }
  assert.ok(native > 150)
})

test('test_no_subdivision_or_historic_name_collides_with_a_country_name_silently', () => {
  const tables = {
    country: countryNameEntries(),
    subdivision: namesIn(SUBDIVISIONS),
    within: namesIn(POLITIES_WITHIN_ONE_COUNTRY),
    across: namesIn(POLITIES_ACROSS_COUNTRIES),
    ambiguous: [...AMBIGUOUS_NAMES.keys()].map((name) => ({ name, countryCode: '' })),
  }
  const owners = new Map<string, Set<string>>()
  for (const [table, entries] of Object.entries(tables)) {
    for (const { name, countryCode } of entries) {
      assert.notEqual(name, '')
      const found = owners.get(name) ?? new Set()
      owners.set(name, found.add(`${table} ${countryCode}`.trim()))
    }
  }
  const collisions = [...owners]
    .filter(([, found]) => found.size > 1)
    .map(([name, found]) => `${name}: ${[...found].join(', ')}`)
  // Each of these is in the ambiguous table, which says what happens.
  assert.deepEqual(collisions.sort(), [
    'georgia: country GE, ambiguous',
    'granada: country GD, ambiguous',
    'guadalupe: country GP, ambiguous',
    'san bartolome: country BL, ambiguous',
    'san martin: country MF, ambiguous',
    'santa elena: country SH, ambiguous',
    'santa lucia: country LC, ambiguous',
  ])
})

test('test_no_table_lists_a_name_twice_or_a_code_that_does_not_exist', () => {
  for (const table of [SUBDIVISIONS, POLITIES_WITHIN_ONE_COUNTRY, POLITIES_ACROSS_COUNTRIES]) {
    const names = namesIn(table)
    const repeated = names.filter(
      ({ name }, index) => names.findIndex((other) => other.name === name) !== index
    )
    assert.deepEqual(repeated, [])
    for (const { countryCode } of names) assert.ok(COUNTRY_CODES.includes(countryCode))
  }
  for (const { candidates, otherwise } of AMBIGUOUS_NAMES.values()) {
    for (const code of candidates) assert.ok(COUNTRY_CODES.includes(code), code)
    assert.ok(otherwise === null || candidates.includes(otherwise))
  }
})

test('test_ten_thousand_places_resolve_within_budget', (t) => {
  const endings = [
    'Jalisco, México',
    'of Wessex, England',
    'Reino de Bramasol',
    'Guanajuato, León',
    'cerca de Nueva España (?)',
  ]
  const texts = Array.from(
    { length: 10_000 },
    (_, index) => `Villa ${index}, Comarca ${index % 97}, ${endings[index % endings.length]}`
  )
  const budget = new CpuBudget(1_000)
  const found = budget.measure('10,000 places', () => texts.map((text) => placeCountry(text)))
  t.diagnostic(budget.report())
  assert.equal(found.filter(({ countryCode }) => countryCode !== null).length, 8_000)
  budget.assertKept()
})
