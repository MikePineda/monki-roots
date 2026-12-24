import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { yearViolations } from '../testing/person_year_rule.ts'
import { readsCorrections, readsPlaces } from '../testing/reads_places.ts'

/** These hold the rules of years and places. Everybody else asks them. */
const RULES = ['genealogy', 'places']

const folders = readdirSync(import.meta.dirname, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map(({ name }) => name)

/** Whatever is not named above is judged, a new folder too. */
const sources = folders
  .filter((folder) => !RULES.includes(folder))
  .flatMap((folder) =>
    readdirSync(`${import.meta.dirname}/${folder}`, { recursive: true, encoding: 'utf8' })
      .filter((path) => path.endsWith('.ts') && !path.endsWith('.test.ts'))
      .map((path) => `${folder}/${path}`)
  )
  .map((path) => ({ path, text: readFileSync(`${import.meta.dirname}/${path}`, 'utf8') }))

test('test_a_new_folder_of_the_domain_is_looked_at_before_it_goes_in', () => {
  // The web follows the values of the judged ones too: `architecture.spec.ts`.
  assert.deepEqual(folders.sort(), ['explorer', 'genealogy', 'journey', 'places'])
})

test('test_only_one_file_takes_the_year_of_a_person', () => {
  assert.ok(sources.length > 30)
  const offenders = sources.flatMap((source) =>
    yearViolations(source, {
      yearFiles: ['explorer/person_year.ts', 'explorer/event_year.ts'],
    }).map((violation) => `${source.path}: ${violation}`)
  )
  assert.deepEqual(offenders, [])
})

test('test_the_place_of_an_event_is_asked_to_event_place', () => {
  assert.deepEqual(
    sources
      .filter(({ text }) => readsPlaces(text) || readsCorrections(text))
      .map(({ path }) => path),
    []
  )
})
