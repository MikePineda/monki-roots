import { calendarDay, factOfTheDay } from './fact_of_the_day'

const FACTS = ['a', 'b', 'c', 'd', 'e']
const on = (now: Date, turn = 0, version = '"v1"') =>
  factOfTheDay(FACTS, { day: calendarDay(now), version, turn })

describe('factOfTheDay', () => {
  it('test_the_fact_of_the_day_is_stable_for_a_day_and_changes_the_next', () => {
    const morning = on(new Date(2026, 11, 23, 0, 1))

    expect(on(new Date(2026, 11, 23, 23, 59))).toBe(morning)
    expect(on(new Date(2026, 11, 24, 0, 1))).not.toBe(morning)
    // The end of a year is a day like any other.
    expect(on(new Date(2027, 0, 1))).not.toBe(on(new Date(2026, 11, 31)))
  })

  it('test_another_fact_never_repeats_until_all_were_shown', () => {
    const now = new Date(2026, 11, 23)
    const shown = FACTS.map((_, turn) => on(now, turn))

    expect(new Set(shown).size).toBe(FACTS.length)
    expect(on(now, FACTS.length)).toBe(shown[0])
  })

  it('test_the_version_of_the_tree_moves_the_start', () => {
    const versions = ['"v1"', '"v2"', '"v3"', '"v4"', '"v5"']
    const first = versions.map((version) => on(new Date(2026, 11, 23), 0, version))

    expect(new Set(first).size).toBeGreaterThan(1)
  })

  it('test_a_tree_without_facts_has_no_fact_of_the_day', () => {
    expect(factOfTheDay([], { day: 1, version: '', turn: 3 })).toBeNull()
  })
})
