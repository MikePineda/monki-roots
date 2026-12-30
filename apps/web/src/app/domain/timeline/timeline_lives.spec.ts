import { redactLiving, type TreeData } from '@monkiroots/shared'
import { cpuMsInTurns, smallEvent, smallTree, syntheticTree } from '@monkiroots/shared/testing'
import { fictionalFamily } from '../../../testing/fictional-family'
import { annotateTree } from '../tree/annotated_tree'
import { TimelineLives } from './timeline_lives'

const NOW = 2026
const livesOf = (tree: TreeData = fictionalFamily(), viewer = 'root') =>
  new TimelineLives(annotateTree(tree), viewer, NOW)
const person = (tree: TreeData, id: string) => tree.persons.find((one) => one.id === id)!

/** 121 fathers and mothers, all of them alive in 1850 and nobody longer than 110 years. */
function manyAlive(): TreeData {
  const persons: Parameters<typeof smallTree>[0] = {}
  for (let at = 0; at < 60; at++) {
    persons[`p${at}`] = {
      ...{ father: `p${at + 1}`, mother: `m${at + 1}` },
      ...{ born: 1800 - at, died: 1850 },
    }
    persons[`m${at + 1}`] = { born: 1800, died: 1900 }
  }
  persons['p60'] = { born: 1740, died: 1850 }
  return smallTree(persons)
}

describe('TimelineLives', () => {
  it('test_the_range_goes_from_the_earliest_life_to_this_year', () => {
    expect(livesOf().summary()).toMatchObject({
      range: { from: { year: 1100, isEstimate: false }, to: NOW },
      undated: 0,
    })
  })

  it('test_the_range_and_the_ages_come_from_years_that_can_be_true', () => {
    const lives = livesOf(
      smallTree({
        me: { father: 'dad', born: 1100 },
        dad: { father: 'old', born: 1040, died: 1110 },
        old: { father: 'myth', died: smallEvent('/+2020') },
        myth: { father: 'undated', born: smallEvent('-9998'), died: 1005 },
      }),
      'me'
    )

    // The father of whoever has the placeholder, one generation before the 945 worked out.
    expect(lives.summary().range?.from).toEqual({ year: 915, isEstimate: true })
    expect(lives.aliveIn(2016, 0).total).toBe(0)
    expect(lives.aliveIn(1050, 0).rows.map(({ id, age }) => [id, age])).toEqual([
      ['dad', { years: 10, isEstimate: false }],
      ['old', { years: 40, isEstimate: true }],
    ])
    for (let year = 910; year <= NOW; year += 10) {
      for (const { age } of lives.aliveIn(year, 0).rows) expect(age.years).toBeLessThanOrEqual(110)
    }
  })

  it('test_who_was_alive_is_listed_nearest_generation_first', () => {
    const { rows, total } = livesOf().aliveIn(1925, 0)

    expect(rows.map(({ id, generation }) => [id, generation])).toEqual([
      ['grandpa', 2],
      ['grandma', 2],
      ['mumsDad', 2],
      ['founder', 3],
    ])
    expect(total).toBe(4)
    expect(rows[0]).toMatchObject({
      kinship: { es: 'abuelo', en: 'grandfather' },
      branch: 'fathersFather',
      life: { from: { year: 1920 }, to: { year: 1990, isEstimate: false } },
      age: { years: 5, isEstimate: false },
    })
  })

  it('test_an_age_with_either_end_estimated_is_an_estimate', () => {
    const [grandpa, grandma] = livesOf().aliveIn(1925, 0).rows

    expect(grandpa.age.isEstimate).toBe(false)
    // Nobody recorded when she died.
    expect(grandma.age).toEqual({ years: 3, isEstimate: true })
  })

  it('test_a_recorded_about_year_is_an_estimate', () => {
    const tree = fictionalFamily()
    person(tree, 'grandpa').birth!.formal = 'A+1920'

    expect(livesOf(tree).aliveIn(1925, 0).rows[0]).toMatchObject({
      ...{ id: 'grandpa', age: { years: 5, isEstimate: true } },
      life: { from: { year: 1920, isEstimate: true }, to: { isEstimate: false } },
    })
  })

  it('test_everybody_counts_once_among_the_grandparents', () => {
    expect(livesOf().aliveIn(1925, 0)).toMatchObject({
      only: { fathersFather: 1, fathersMother: 1, mothersFather: 1, mothersMother: 0 },
      // Quimbo, by both sides.
      several: 1,
      parents: 0,
    })
    expect(livesOf().aliveIn(1956, 0).parents).toBe(2)
  })

  it('test_the_engine_pages_who_was_alive', () => {
    const lives = livesOf(manyAlive(), 'p0')
    const pages = [0, 1, 2, 3].map((page) => lives.aliveIn(1850, page))

    expect(pages.map(({ rows }) => rows.length)).toEqual([50, 50, 20, 0])
    expect(pages.map(({ total }) => total)).toEqual([120, 120, 120, 120])
    const ids = pages.flatMap(({ rows }) => rows.map(({ id }) => id))
    expect(new Set(ids).size).toBe(120)
  })

  it('test_each_period_counts_those_alive_at_some_point_of_it', () => {
    const { periods, periodYears } = livesOf().summary()
    const total = (year: number) =>
      periods.find(({ from, to }) => from <= year && year <= to)!.total

    expect(periodYears).toBe(50)
    expect(periods[0]).toMatchObject({ from: 1051, to: 1100, total: 1 })
    expect(periods.at(-1)).toMatchObject({ from: 2001, to: NOW })
    // Myth until 1160, and nobody before 1860.
    expect([1101, 1151, 1201, 1851].map(total)).toEqual([1, 1, 0, 2])
    for (const { total: all, only, several, parents } of periods) {
      const parts = Object.values(only).reduce((sum, one) => sum + one, several + parents)
      expect(parts).toBe(all)
    }
  })

  it('test_a_line_goes_from_the_viewer_back_with_what_each_life_is_known_by', () => {
    const line = livesOf().line('fathersFather')!

    expect(line.total).toBe(6)
    expect(line.persons.map(({ id }) => id)).toEqual([
      ...['root', 'dad', 'grandpa', 'founder', 'undated', 'myth'],
    ])
    expect(line.persons.map(({ life }) => life && [life.from, life.to])).toEqual([
      null,
      [
        { year: 1950, isEstimate: false },
        { year: 2010, isEstimate: true },
      ],
      [
        { year: 1920, isEstimate: false },
        { year: 1990, isEstimate: false },
      ],
      [
        { year: 1890, isEstimate: false },
        { year: 1950, isEstimate: true },
      ],
      [
        { year: 1860, isEstimate: true },
        { year: 1920, isEstimate: true },
      ],
      [
        { year: 1100, isEstimate: false },
        { year: 1160, isEstimate: true },
      ],
    ])
    expect(line.persons.map(({ legendary }) => legendary).at(-1)).toBe(true)
    expect(livesOf().line('mothersMother')).toBeNull()
  })

  it('test_a_very_long_line_stops_at_150_and_says_how_long_it_is', () => {
    const persons: Parameters<typeof smallTree>[0] = {}
    for (let at = 0; at < 200; at++) persons[`p${at}`] = { father: `p${at + 1}`, born: 2000 - at }
    const line = livesOf(smallTree(persons), 'p0').line('fathersFather')!

    expect(line.total).toBe(201)
    expect(line.persons).toHaveLength(150)
  })

  it('test_a_living_person_has_no_life_beyond_what_the_snapshot_carries', () => {
    const tree = fictionalFamily()
    Object.assign(person(tree, 'dad'), { living: true })
    const dadIn = (policy: 'full' | 'hidden') => {
      const lives = livesOf(redactLiving(tree, policy))
      const alive = lives.aliveIn(1960, 0).rows.map(({ id }) => id)
      return { life: lives.line('fathersFather')!.persons[1].life, alive: alive.includes('dad') }
    }

    expect(dadIn('full')).toEqual({
      life: { from: { year: 1950, isEstimate: false }, to: null },
      alive: true,
    })
    expect(dadIn('hidden')).toEqual({ life: null, alive: false })
  })

  it('test_the_life_of_the_viewer_follows_the_same_rules_as_the_others', () => {
    const lifeOf = (viewer: object) =>
      livesOf(
        smallTree({ me: { father: 'dad', ...viewer }, dad: { father: 'gramps' }, gramps: {} }),
        'me'
      ).line('fathersFather')!.persons[0].life
    const year = (at: number, isEstimate = false) => ({ year: at, isEstimate })

    expect(lifeOf({ born: 1900, died: 1970 })).toEqual({ from: year(1900), to: year(1970) })
    expect(lifeOf({ born: 1900 })).toEqual({ from: year(1900), to: year(1960, true) })
    expect(lifeOf({ born: 1990 })).toEqual({ from: year(1990), to: year(NOW, true) })
    expect(lifeOf({ died: 1970 })).toEqual({ from: year(1910, true), to: year(1970) })
    expect(lifeOf({ born: 1900, died: 1800 })).toEqual({
      ...{ from: year(1900), to: year(1960, true) },
    })
    expect(lifeOf({ living: true, born: 1990 })).toEqual({ from: year(1990), to: null })
    expect(lifeOf({ living: true })).toBeNull()
    expect(lifeOf({})).toBeNull()
  })

  it('test_a_tree_without_dates_has_no_range', () => {
    const lives = livesOf(smallTree({ root: { father: 'dad' }, dad: { father: 'gramps' } }))

    expect(lives.summary()).toEqual({ range: null, undated: 2, periodYears: 0, periods: [] })
    expect(lives.aliveIn(1900, 0)).toMatchObject({ total: 0, rows: [] })
  })

  it('test_the_questions_of_the_timeline_stay_within_their_budget', () => {
    const tree = syntheticTree({
      ...{ seed: 5, personCount: 100_000, depth: 40, collapseRate: 0.2, spineLength: 150 },
    })
    // Each round reads the tree anew. The cheapest one is the cost of the code; the others
    // also pay for what else the machine is doing.
    const times = cpuMsInTurns(5, () => {
      const annotated = annotateTree(tree)
      let lives: TimelineLives
      return {
        'open': () => {
          lives = new TimelineLives(annotated, tree.rootPersonId, NOW)
          lives.summary()
          lives.line('fathersFather')
        },
        'slide over 100 years and read a page': () => {
          for (let year = 1500; year < 1600; year++) lives.aliveIn(year, 0)
          lives.aliveIn(1599, 3)
        },
      }
    })
    const report = Object.entries(times)
      .map(([name, [ms]]) => `${name}: ${ms.toFixed(0)} ms`)
      .join(', ')
    console.info(`100,000 persons: ${report}`)

    expect(times['open'][0], report).toBeLessThanOrEqual(1500)
    expect(times['slide over 100 years and read a page'][0], report).toBeLessThanOrEqual(600)
  })
})
