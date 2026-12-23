import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseGedcomxDate, resolveYear, yearFromText } from './gedcomx_date.ts'

const exact = (year: number, month: number | null = null, day: number | null = null) => ({
  year,
  month,
  day,
  approximate: false,
  range: null,
})
const point = (year: number) => ({ year, month: null, day: null })

test('test_a_full_formal_date_has_year_month_and_day', () => {
  assert.deepEqual(parseGedcomxDate('+1836-04-03'), exact(1836, 4, 3))
  assert.deepEqual(parseGedcomxDate(' +1836-04-03T10:20:00Z '), exact(1836, 4, 3))
})

test('test_a_formal_date_may_stop_at_the_month', () => {
  assert.deepEqual(parseGedcomxDate('+1836-04'), exact(1836, 4))
})

test('test_a_formal_date_may_stop_at_the_year', () => {
  assert.deepEqual(parseGedcomxDate('+1836'), exact(1836))
})

test('test_bce_formal_date_becomes_a_negative_year', () => {
  assert.deepEqual(parseGedcomxDate('-0050'), exact(-50))
})

test('test_an_approximate_formal_date_says_so', () => {
  assert.deepEqual(parseGedcomxDate('A+1700'), { ...exact(1700), approximate: true })
})

test('test_a_closed_range_has_both_ends_and_the_year_it_starts', () => {
  assert.deepEqual(parseGedcomxDate('+1700/+1750'), {
    ...exact(1700),
    range: { from: point(1700), to: point(1750) },
  })
  assert.deepEqual(parseGedcomxDate('-0050/+0010')?.range, { from: point(-50), to: point(10) })
})

test('test_a_range_with_an_open_start_takes_the_year_it_ends', () => {
  assert.deepEqual(parseGedcomxDate('/+1750'), {
    ...exact(1750),
    range: { from: null, to: point(1750) },
  })
})

test('test_a_range_with_an_open_end_has_no_end', () => {
  assert.deepEqual(parseGedcomxDate('+1700/'), {
    ...exact(1700),
    range: { from: point(1700), to: null },
  })
})

test('test_an_approximate_range_is_both', () => {
  assert.deepEqual(parseGedcomxDate('A+1700/+1750'), {
    ...exact(1700),
    approximate: true,
    range: { from: point(1700), to: point(1750) },
  })
})

for (const garbage of [
  '',
  '/',
  'A',
  '1836',
  '+836',
  '+18x6',
  '+1836-4',
  '+1836-0a',
  '+1836-04-3',
  '+1836/04/03',
  '+1836-04-031',
  '+1836-04-03T',
  '+1836-04-03 10:00',
  '+1836T10:00',
  '+0000',
  '+1836-13',
  '+1836-02-30',
  '+1700/xx',
  '+1750/+1700',
  '+1700/+1710/+1720',
  'abt 1650',
]) {
  test(`test_garbage_is_not_a_formal_date (${JSON.stringify(garbage)})`, () => {
    assert.equal(parseGedcomxDate(garbage), null)
  })
}

for (const [text, year] of [
  ['abt 1650', 1650],
  ['12 Mar 1750', 1750],
  ['1750', 1750],
  ['12/03/1750', 1750],
  ['between 1700 and 1750', 1700],
  ['1650/51', 1650],
  ['about 850', 850],
  ['12 Mar 0850', 850],
  ['ca. 50 BC', -50],
  ['50 B.C.', -50],
  ['44 BCE', -44],
  ['50 a. C.', -50],
  ['50 a.C.', -50],
  ['15 de marzo de 44 a. de C.', -44],
  ['1250 antes de Cristo', -1250],
  ['BC 44', -44],
  ['50 d. C.', 50],
  ['AD 50', 50],
  ['50 CE', 50],
] as const) {
  test(`test_a_typed_date_gives_its_year (${text})`, () => {
    assert.equal(yearFromText(text), year)
  })
}

for (const text of ['', 'unknown', '12 Mar', '3rd century', '0 BC', '123456']) {
  test(`test_a_text_without_a_year_gives_null (${JSON.stringify(text)})`, () => {
    assert.equal(yearFromText(text), null)
  })
}

test('test_the_formal_date_wins_and_the_original_text_is_the_fallback', () => {
  assert.equal(resolveYear('+1712-03-04', 'about 1700'), 1712)
  assert.equal(resolveYear('nonsense', 'about 1700'), 1700)
  assert.equal(resolveYear(null, '50 BC'), -50)
  assert.equal(resolveYear(null, null), null)
})
