import assert from 'node:assert/strict'
import { test } from 'node:test'
import { SeededRandom } from '../../testing/seeded_random.ts'
import { smallEvent } from '../../testing/small_event.ts'
import { smallTree } from '../../testing/small_tree.ts'
import type { SmallTreePerson } from '../../testing/small_tree.ts'
import { syntheticTree } from '../../testing/synthetic_tree.ts'
import {
  BIRTH_HOLDS,
  credibleYears,
  credibleYearFlags,
  DEATH_HOLDS,
  yearsThatHold,
} from './credible_years.ts'
import { estimatedYear } from './estimated_year.ts'
import { ageAtDeath, LONGEST_PLAUSIBLE_LIFE, yearsBefore, yearsBetween } from './lifespan.ts'
import { classifyReliability } from './reliability.ts'
import { aliveInYear, lifeSpans } from './life_spans.ts'
import { buildTreeGraph } from './tree_graph.ts'
import type { LifeEvent, Person } from './tree_graph.ts'

const before = (year: number) => smallEvent(`/+${String(year).padStart(4, '0')}`)
const after = (year: number) => smallEvent(`+${String(year).padStart(4, '0')}/`)
const graphOf = (persons: Record<string, SmallTreePerson>) => buildTreeGraph(smallTree(persons))

/** From when to when somebody lived, `c.` for what is worked out. */
function lifeOf(persons: Record<string, SmallTreePerson>, id = 'old'): string {
  const graph = graphOf(persons)
  const years = credibleYears(graph)[graph.indexById.get(id)!]
  const text = (year: number | null, isEstimate: boolean) => `${isEstimate ? 'c.' : ''}${year}`
  return `${text(years.birth, years.birthIsEstimate)} ${text(years.death, years.deathIsEstimate)}`
}

/** Somebody whose child was born in 1040. */
const medieval = (old: SmallTreePerson) => ({ me: { father: 'old', born: 1040 }, old })

test('test_a_death_before_a_year_does_not_make_a_medieval_person_alive_today', () => {
  const persons = medieval({ died: before(2020) })
  assert.equal(lifeOf(persons), 'c.1010 c.1070')
  const rows = lifeSpans(graphOf(persons), 'me', { untilYear: 2026 })
  assert.deepEqual(aliveInYear(rows, 2016), [])
  // The same when only the text says it.
  const typed: LifeEvent = { ...before(2020), formal: null, original: 'Before 2020' }
  assert.equal(lifeOf(medieval({ died: typed })), 'c.1010 c.1070')
})

test('test_nobody_lives_past_the_limit_of_their_death', () => {
  assert.equal(lifeOf(medieval({ died: before(1050) })), 'c.1010 c.1050')
  assert.equal(lifeOf({ old: { born: 1600, died: before(1640) } }), '1600 c.1640')
  assert.equal(lifeOf({ old: { born: 1600, died: before(1800) } }), '1600 c.1660')
  // It says more than the estimate, which would have them born after it.
  assert.equal(lifeOf(medieval({ died: before(1005) })), 'c.945 c.1005')
})

test('test_with_nothing_else_a_limit_places_somebody_as_an_estimate', () => {
  assert.equal(lifeOf({ old: { died: before(1700) } }), 'c.1640 c.1700')
  assert.equal(lifeOf({ old: { born: before(1700) } }), 'c.1700 c.1760')
  assert.equal(lifeOf({ old: { died: after(1700) } }), 'c.1640 c.1700')
  assert.deepEqual(estimatedYear(graphOf({ old: { died: before(1700) } }), 'old'), {
    ...{ year: 1700, isEstimate: true },
  })
})

test('test_an_open_end_is_a_limit_the_same_way', () => {
  assert.equal(lifeOf(medieval({ died: after(1060) })), 'c.1010 c.1070')
  assert.equal(lifeOf(medieval({ died: after(1080) })), 'c.1010 c.1080')
  assert.equal(lifeOf(medieval({ born: after(1015) })), 'c.1015 c.1075')
  assert.equal(lifeOf(medieval({ born: before(1000) })), 'c.1000 c.1060')
  // Neither can be true of whoever had a child in 1040.
  assert.equal(lifeOf(medieval({ died: after(1900) })), 'c.1010 c.1070')
  assert.equal(lifeOf(medieval({ born: after(1900) })), 'c.1010 c.1070')
})

test('test_a_limit_of_the_birth_holds_beside_a_date_of_death', () => {
  assert.equal(lifeOf({ old: { born: before(1700), died: 1790 } }), 'c.1700 1790')
  assert.equal(lifeOf({ old: { born: before(1900), died: 1790 } }), 'c.1730 1790')
  assert.equal(lifeOf({ old: { born: after(1760), died: 1790 } }), 'c.1760 1790')
})

test('test_a_placeholder_birth_is_no_date', () => {
  const placeholder = smallEvent('-9998')
  assert.equal(lifeOf({ old: { born: placeholder, died: -1049 } }), 'c.-1109 -1049')
  assert.equal(lifeOf(medieval({ born: placeholder })), 'c.1010 c.1070')
  assert.equal(lifeOf({ old: { born: placeholder } }), 'null null')
  assert.equal(lifeOf({ old: { born: smallEvent('-5000') } }), '-5000 c.-4940')
})

test('test_a_placeholder_is_not_passed_to_the_parents', () => {
  const graph = graphOf({
    me: { father: 'old', born: -1050 },
    old: { father: 'elder', born: smallEvent('-9998'), died: -1049 },
    elder: { father: 'eldest' },
  })
  // One generation before the birth worked out from the death, -1109.
  assert.equal(estimatedYear(graph, 'elder')?.year, -1139)
  assert.equal(estimatedYear(graph, 'eldest')?.year, -1169)
})

test('test_a_life_of_centuries_keeps_the_year_that_fits_the_family', () => {
  const long = { born: 1010, died: 1400 }
  assert.equal(lifeOf(medieval(long)), '1010 c.1070')
  assert.equal(lifeOf({ me: { father: 'old', born: 1370 }, old: long }), 'c.1340 1400')
  // The children go before the parents.
  const parents = { old: { ...long, father: 'dad' }, dad: { born: 1310 } }
  assert.equal(lifeOf(parents), 'c.1340 1400')
  assert.equal(lifeOf({ me: { father: 'old', born: 1040 }, ...parents }), '1010 c.1070')
  assert.equal(lifeOf({ old: { ...long, mother: 'mum' }, mum: { died: 1040 } }), '1010 c.1070')
  assert.equal(lifeOf({ old: long }), 'c.1340 1400')
  // Neither fits.
  assert.equal(lifeOf(medieval({ born: 100, died: 1700 })), 'c.1010 c.1070')
})

test('test_whoever_has_a_rejected_birth_is_dated_by_the_one_worked_out', () => {
  const yearOf = (persons: Record<string, SmallTreePerson>, id: string) =>
    estimatedYear(graphOf(persons), id)
  const late = { old: { born: 1390, died: 1510, sources: 2 } }
  assert.deepEqual(yearOf(late, 'old'), { year: 1450, isEstimate: true })
  assert.equal(classifyReliability(graphOf(late)).get('old'), 'legendary')
  const recent = { old: { father: 'dad', born: 1900, died: 2015 } }
  assert.deepEqual(yearOf(recent, 'dad'), { year: 1925, isEstimate: true })
  assert.equal(lifeOf(recent, 'dad'), 'c.1925 c.1985')
  // Nobody recorded a birth: as always.
  assert.deepEqual(yearOf({ old: { died: 1510 } }, 'old'), { year: 1510, isEstimate: false })
})

test('test_a_date_always_wins_over_a_limit', () => {
  assert.equal(lifeOf({ old: { born: 1010, died: after(1900) } }), '1010 c.1070')
  assert.equal(lifeOf({ old: { born: before(1500), died: 1900 } }), 'c.1840 1900')
  assert.equal(lifeOf({ old: { born: after(1800), died: 1750 } }), 'c.1690 1750')
  assert.equal(lifeOf({ old: { born: 1750, died: before(1700) } }), '1750 c.1810')
  // Also when the family is nearer to the limit.
  assert.equal(
    lifeOf({ me: { father: 'old', born: 1890 }, old: { born: 1010, died: after(1900) } }),
    '1010 c.1070'
  )
})

test('test_a_life_of_110_years_is_kept_and_of_111_is_not', () => {
  assert.equal(lifeOf({ old: { born: 1700, died: 1810 } }), '1700 1810')
  assert.equal(lifeOf({ old: { born: 1700, died: 1811 } }), 'c.1751 1811')
})

test('test_a_death_long_after_the_birth_of_a_child_is_not_used', () => {
  assert.equal(lifeOf(medieval({ died: 1150 })), 'c.1090 1150')
  assert.equal(lifeOf(medieval({ died: 1151 })), 'c.1010 c.1070')
  // Whoever has no date between them does not hide it, and no estimate counts against a date.
  const through = (died: number) =>
    lifeOf({ me: { father: 'dad', born: 1040 }, dad: { father: 'old' }, old: { died } })
  assert.deepEqual([through(1150), through(1151)], ['c.1090 1150', 'c.980 c.1040'])
})

test('test_no_year_of_the_living_decides_about_a_recorded_date', () => {
  const persons = (born: number | undefined): Record<string, SmallTreePerson> => ({
    me: { father: 'old', living: true, born },
    old: { died: before(2020) },
  })
  assert.equal(lifeOf(persons(1950)), lifeOf(persons(undefined)))
  const long = (born: number | undefined): Record<string, SmallTreePerson> => ({
    me: { father: 'old', living: true, born },
    old: { born: 1900, died: 2015 },
  })
  assert.equal(lifeOf(long(1935)), 'c.1955 2015')
  assert.equal(lifeOf(long(1935)), lifeOf(long(undefined)))
})

test('test_nothing_is_worked_out_about_the_living', () => {
  assert.equal(lifeOf({ me: { father: 'old', born: 1990 }, old: { living: true } }), 'null null')
  assert.equal(lifeOf({ old: { living: true, born: 1950 } }), '1950 null')
  assert.equal(lifeOf({ old: { living: true, born: smallEvent('-9998') } }), 'null null')
  // Their parents keep the estimate they always had.
  const graph = graphOf({ me: { father: 'old', living: true, born: 1950 } })
  assert.deepEqual(estimatedYear(graph, 'old'), { year: 1920, isEstimate: true })
})

test('test_a_recorded_year_holds_unless_it_cannot_be_true', () => {
  const holds = (old: SmallTreePerson) => {
    const graph = graphOf(medieval(old))
    const { birthHolds, deathHolds } = credibleYears(graph)[graph.indexById.get('old')!]
    return [birthHolds, deathHolds]
  }
  assert.deepEqual(holds({ born: 1010, died: 1070 }), [true, true])
  assert.deepEqual(holds({}), [false, false])
  assert.deepEqual(holds({ died: before(1090) }), [false, false])
  assert.deepEqual(holds({ died: before(1005) }), [false, true])
  assert.deepEqual(holds({ born: before(2020), died: 1080 }), [false, true])
  assert.deepEqual(holds({ died: before(2020) }), [false, false])
  assert.deepEqual(holds({ born: smallEvent('-9998'), died: 1070 }), [false, true])
  assert.deepEqual(holds({ born: 1010, died: 1400 }), [true, false])
})

/** What people type, in some persons of a tree: without a sense, but the same each time. */
function withBadDates(persons: readonly Person[], random: SeededRandom): Person[] {
  const event = (): LifeEvent => {
    const year = random.between(1, 2020)
    const text = String(year).padStart(4, '0')
    return smallEvent(
      random.pick([`+${text}`, `-${text}`, `/+${text}`, `+${text}/`, 'A/+2020', '-9998'])
    )
  }
  return persons.map((person) => ({
    ...person,
    birth: random.chance(0.15) ? event() : random.chance(0.1) ? null : person.birth,
    death: person.living || !random.chance(0.2) ? person.death : event(),
  }))
}

test('test_nobody_is_ever_older_than_the_longest_plausible_life', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const tree = syntheticTree({ seed, personCount: 1500, depth: 12, spineLength: 60 })
    const persons = withBadDates(tree.persons, new SeededRandom(seed))
    const graph = buildTreeGraph({ ...tree, persons })
    const rows = lifeSpans(graph, tree.rootPersonId, { untilYear: 2026 })
    let dead = 0
    for (const { person, from, to } of rows) {
      const { living } = persons[graph.indexById.get(person)!]
      if (living) continue
      dead++
      const age = yearsBetween(from, to!)
      assert.ok(age >= 0 && age <= LONGEST_PLAUSIBLE_LIFE, `seed ${seed} ${person}: ${from} ${to}`)
    }
    assert.ok(dead > 500)
    for (const [row, { living, birth }] of persons.entries()) {
      const years = credibleYears(graph)[row]
      if (living || birth === null || years.birthHolds || years.birth === null) continue
      // Neither are their undated parents younger than one generation before.
      assert.equal(years.year, years.birth, `seed ${seed} ${persons[row].id}`)
      for (const parent of [graph.fatherOf[row], graph.motherOf[row]]) {
        if (parent < 0 || persons[parent].birth || persons[parent].death) continue
        assert.ok(credibleYears(graph)[parent].year! <= yearsBefore(years.birth, 30))
      }
    }
    for (const person of persons) assert.ok((ageAtDeath(person) ?? 0) <= LONGEST_PLAUSIBLE_LIFE)
  }
})

test('test_the_flags_say_which_years_hold_as_the_years_in_full_do', () => {
  const people: SmallTreePerson[] = [
    { born: 1010, died: 1070 },
    { died: before(1005) },
    { born: before(2020), died: 1080 },
    { living: true, born: 1950 },
    { living: true, born: smallEvent('-9998') },
    {},
  ]
  for (const old of people) {
    const graph = graphOf(medieval(old))
    const flags = Array.from(credibleYearFlags(graph), (flag) => [
      (flag & BIRTH_HOLDS) !== 0,
      (flag & DEATH_HOLDS) !== 0,
    ])
    const inFull = credibleYears(graph).map(({ birthHolds, deathHolds }) => [
      birthHolds,
      deathHolds,
    ])
    assert.deepEqual(flags, inFull)
    // Asked one by one of a graph that knows nothing yet.
    for (const [row, flag] of credibleYearFlags(graph).entries()) {
      assert.equal(yearsThatHold({ ...graph }, row), flag & (BIRTH_HOLDS | DEATH_HOLDS))
    }
  }
})
