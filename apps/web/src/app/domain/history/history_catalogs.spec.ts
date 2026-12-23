import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { LANGUAGES } from '../language'
import { HISTORY_REGIONS, type HistoryEvent } from './history_event'

const folder = join(process.cwd(), 'public/content/history')
const [reference, ...others] = LANGUAGES.map(
  (language) => JSON.parse(readFileSync(join(folder, `${language}.json`), 'utf8')) as HistoryEvent[]
)

describe('history catalogs', () => {
  it('test_history_catalogs_have_the_same_events_in_both_languages', () => {
    const facts = (events: HistoryEvent[]) =>
      events.map(({ id, year, region }) => `${id} ${year} ${region}`)

    expect(readdirSync(folder).sort()).toEqual(LANGUAGES.map((l) => `${l}.json`).sort())
    expect(others).toHaveLength(LANGUAGES.length - 1)
    for (const events of others) expect(facts(events)).toEqual(facts(reference))
    expect(new Set(reference.map(({ id }) => id)).size).toBe(reference.length)
  })

  it('test_history_years_are_ordered_and_have_no_year_zero', () => {
    const years = reference.map(({ year }) => year)

    expect(years.length).toBeGreaterThanOrEqual(110)
    expect(years).toEqual([...years].sort((a, b) => a - b))
    expect(years).not.toContain(0)
    expect(years.every(Number.isInteger)).toBe(true)
    expect(years[0]).toBeGreaterThanOrEqual(-300)
    expect(years.at(-1)).toBeLessThanOrEqual(1950)
  })

  it('test_every_event_has_a_region_and_a_short_title_without_a_full_stop', () => {
    for (const { id, region, title } of [reference, ...others].flat()) {
      expect(HISTORY_REGIONS, id).toContain(region)
      expect(title.trim(), id).toBe(title)
      expect(title.length, id).toBeGreaterThan(5)
      expect(title.length, id).toBeLessThanOrEqual(50)
      expect(title, id).not.toMatch(/\.$/)
    }
    expect(new Set(reference.map(({ region }) => region)).size).toBe(HISTORY_REGIONS.length)
  })
})
