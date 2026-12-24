import assert from 'node:assert/strict'
import { test } from 'node:test'
import { resolveYear } from './gedcomx_date.ts'
import { latestYear } from './latest_year.ts'

const DATES: [formal: string | null, original: string | null, latest: number | null][] = [
  ['+1480', 'abt 1480', 1480],
  ['+1480-05-03', null, 1480],
  ['A+1480', null, 1490],
  ['+1480/+1520', null, 1520],
  ['A+1480/+1520', null, 1530],
  ['/+1480', null, 1480],
  ['+1480/', null, 1600],
  ['-0050', null, -50],
  [null, '12 May 1480', 1480],
  [null, 'abt 1480', 1490],
  [null, 'between 1480 and 1520', 1530],
  [null, 'after 1480', 1600],
  [null, 'abt 50 BC', -40],
  ['unreadable', 'abt 1480', 1490],
  [null, null, null],
]

for (const [formal, original, latest] of DATES) {
  test(`test_the_last_possible_year_of_${formal}_or_${original}_is_${latest}`, () => {
    const year = resolveYear(formal, original)
    assert.equal(latestYear({ year, formal, original, placeId: null }), latest)
  })
}
