import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { yearViolations } from '../../testing/person_year_rule.ts'
import { readsPlaces } from '../../testing/reads_places.ts'

const sources = readdirSync(import.meta.dirname)
  .filter((path) => path.endsWith('.ts') && !path.endsWith('.test.ts'))
  .map((path) => ({ path, text: readFileSync(`${import.meta.dirname}/${path}`, 'utf8') }))

test('test_only_one_file_takes_the_year_of_a_person', () => {
  assert.ok(sources.length > 15)
  const offenders = sources.flatMap((source) =>
    yearViolations(source, { yearFiles: ['person_year.ts', 'event_year.ts'] }).map(
      (violation) => `${source.path}: ${violation}`
    )
  )
  assert.deepEqual(offenders, [])
})

test('test_the_place_of_an_event_is_asked_to_event_place', () => {
  assert.deepEqual(
    sources.filter(({ text }) => readsPlaces(text)).map(({ path }) => path),
    []
  )
})
