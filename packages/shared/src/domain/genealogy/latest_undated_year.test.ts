import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cpuMsInTurns } from '../../testing/cpu_ms_in_turns.ts'
import { SeededRandom } from '../../testing/seeded_random.ts'
import { smallEvent } from '../../testing/small_event.ts'
import { smallTree } from '../../testing/small_tree.ts'
import type { SmallTreePerson } from '../../testing/small_tree.ts'
import { syntheticTree } from '../../testing/synthetic_tree.ts'
import { eventPlace, placeStanding } from './event_place.ts'
import { latestUndatedYear } from './latest_undated_year.ts'
import { latestYear } from './latest_year.ts'
import { LONGEST_ASSUMED_LIFE, yearsAfter, yearsBefore, YOUNGEST_PARENT_AGE } from './lifespan.ts'
import { redactLiving } from './living_redaction.ts'
import { buildTreeGraph } from './tree_graph.ts'
import type { LifeEvent, TreeData, TreeGraph } from './tree_graph.ts'

const country = (id: string) => ({ id, name: `Quarzel ${id}`, countryCode: id, lat: 0, lng: 0 })
const PLACES = ['BR', 'AU', 'ES'].map(country)
const undated = (placeId = 'BR') => smallEvent(null, placeId)

function familyOf(persons: Record<string, SmallTreePerson>): TreeData {
  return smallTree(persons, { places: PLACES })
}

function standings(tree: TreeData, id: string) {
  const graph = buildTreeGraph(tree)
  const { birth, death } = graph.persons[graph.indexById.get(id)!]
  return { birth: placeStanding(graph, birth), death: placeStanding(graph, death) }
}

const birthOfParent = (child: SmallTreePerson, parent: SmallTreePerson = {}) =>
  standings(
    familyOf({ child: { father: 'old', ...child }, old: { born: undated(), ...parent } }),
    'old'
  ).birth

test('test_an_undated_ancestor_with_a_child_born_before_the_land_was_reached_is_out_of_its_time', () => {
  assert.equal(birthOfParent({ born: 1200 }), 'out_of_its_time')

  const graph = buildTreeGraph(
    familyOf({ child: { father: 'old', born: 1200 }, old: { born: undated() } })
  )
  const place = eventPlace(graph, graph.persons[1].birth)
  assert.deepEqual([place?.name, place?.countryCode, place?.lat], ['Quarzel BR', null, null])
})

test('test_an_undated_ancestor_with_a_later_child_keeps_the_place', () => {
  assert.equal(birthOfParent({ born: 1600 }), 'recorded')
})

test('test_a_parent_is_at_least_as_old_as_the_youngest_the_app_believes', () => {
  assert.equal(birthOfParent({ born: 1491 + YOUNGEST_PARENT_AGE }), 'out_of_its_time')
  assert.equal(birthOfParent({ born: 1492 + YOUNGEST_PARENT_AGE }), 'recorded')
})

test('test_each_land_has_its_own_limit_and_the_old_world_has_none', () => {
  assert.equal(birthOfParent({ born: 1600 }, { born: undated('AU') }), 'out_of_its_time')
  assert.equal(birthOfParent({ born: 1200 }, { born: undated('ES') }), 'recorded')
})

test('test_the_earliest_child_decides', () => {
  for (const [first, second] of [
    [1200, 1600],
    [1600, 1200],
  ]) {
    const tree = familyOf({
      first: { father: 'old', born: first },
      second: { father: 'old', born: second },
      old: { born: undated() },
    })
    assert.equal(standings(tree, 'old').birth, 'out_of_its_time')
  }
})

test('test_the_bound_passes_through_several_undated_generations', () => {
  const line = (born: number) =>
    familyOf({
      child: { father: 'a', born },
      a: { mother: 'b' },
      b: { father: 'c', born: undated('ES') },
      c: { born: undated() },
    })
  assert.equal(standings(line(1491 + 3 * YOUNGEST_PARENT_AGE), 'c').birth, 'out_of_its_time')
  assert.equal(standings(line(1492 + 3 * YOUNGEST_PARENT_AGE), 'c').birth, 'recorded')
})

test('test_a_doubt_about_the_date_of_the_child_is_not_taken_for_a_certainty', () => {
  assert.equal(birthOfParent({ born: smallEvent('+1480/+1500') }), 'out_of_its_time')
  assert.equal(birthOfParent({ born: smallEvent('+1480/+1520') }), 'recorded')
  assert.equal(birthOfParent({ born: smallEvent('A+1495') }), 'out_of_its_time')
  assert.equal(birthOfParent({ born: smallEvent('A+1500') }), 'recorded')
})

test('test_the_year_of_a_dated_person_is_their_own_whatever_their_children_say', () => {
  // The date of `child` is wrong or that of `a` is: the recorded one of `a` counts above it.
  const tree = familyOf({
    child: { father: 'a', born: 1200 },
    a: { father: 'b', born: 1700 },
    b: { born: undated() },
  })
  assert.equal(standings(tree, 'b').birth, 'recorded')
})

test('test_a_death_bounds_the_birth_of_the_same_person_and_of_those_above', () => {
  const tree = familyOf({
    child: { father: 'old', died: 1300 },
    old: { born: undated() },
    alone: { born: undated(), died: 1300 },
    recent: { born: undated(), died: 1700 },
  })
  assert.equal(standings(tree, 'old').birth, 'out_of_its_time')
  assert.equal(standings(tree, 'alone').birth, 'out_of_its_time')
  assert.equal(standings(tree, 'recent').birth, 'recorded')
})

test('test_an_undated_death_is_judged_by_the_longest_life_after_the_birth', () => {
  const deathOf = (born: number) =>
    standings(familyOf({ child: { father: 'old', born }, old: { died: undated() } }), 'old').death
  const last = 1491 - LONGEST_ASSUMED_LIFE + YOUNGEST_PARENT_AGE
  assert.equal(deathOf(last), 'out_of_its_time')
  assert.equal(deathOf(last + 1), 'recorded')

  const born = (year: number) => familyOf({ old: { born: year, died: undated() } })
  assert.equal(standings(born(1371), 'old').death, 'out_of_its_time')
  assert.equal(standings(born(1372), 'old').death, 'recorded')
})

test('test_a_person_without_children_or_dates_keeps_the_place', () => {
  const tree = familyOf({ alone: { born: undated(), died: undated() } })
  assert.deepEqual(standings(tree, 'alone'), { birth: 'recorded', death: 'recorded' })
})

test('test_an_undated_marriage_is_not_judged', () => {
  const marriage = undated()
  const tree = familyOf({ child: { father: 'old', born: 1200 } })
  tree.couples.push({ person1Id: 'old', person2Id: 'child', marriage })
  assert.equal(placeStanding(buildTreeGraph(tree), marriage), 'recorded')
})

test('test_a_cycle_ends_and_the_rest_of_the_line_is_judged', () => {
  const tree = familyOf({
    child: { father: 'a', born: 1200 },
    a: { father: 'b', born: undated() },
    b: { father: 'c', born: undated() },
    c: { father: 'a', mother: 'd', born: undated() },
    d: { born: undated() },
  })
  assert.equal(buildTreeGraph(tree).cycleWarnings.length, 1)
  assert.equal(standings(tree, 'a').birth, 'out_of_its_time')
  assert.equal(standings(tree, 'd').birth, 'out_of_its_time')
})

test('test_what_the_owner_said_of_an_undated_event_is_never_judged', () => {
  const said = (correctedCountry: string | null) =>
    birthOfParent({ born: 1200 }, { born: { ...undated(), correctedCountry } })
  assert.equal(said('BR'), 'vouched')
  assert.equal(said('ES'), 'corrected')
  assert.equal(said('MX'), 'corrected')
  assert.equal(said(null), 'doubted')
})

test('test_only_the_years_that_the_snapshot_holds_bound_an_ancestor', () => {
  // Absurd on purpose: the only year of the family is that of somebody living.
  const tree = familyOf({
    child: { father: 'old', born: 1200, living: true },
    old: { born: undated() },
  })
  assert.equal(standings(tree, 'old').birth, 'out_of_its_time')
  for (const policy of ['name_only', 'hidden'] as const) {
    assert.equal(standings(redactLiving(tree, policy), 'old').birth, 'recorded')
  }
})

/** The obvious way: ask every child again each time. Only for small trees. */
function slowBirthYear(graph: TreeGraph, row: number): number | null {
  const { birth, death } = graph.persons[row]
  if (birth !== null && birth.year !== null) return latestYear(birth)
  const { offsets, values } = graph.childrenOf
  const bounds = [
    death && latestYear(death),
    ...Array.from(values.subarray(offsets[row], offsets[row + 1]), (child) => {
      const year = slowBirthYear(graph, child)
      return year === null ? null : yearsBefore(year, YOUNGEST_PARENT_AGE)
    }),
  ].filter((year) => year !== null)
  return bounds.length === 0 ? null : Math.min(...bounds)
}

test('test_every_bound_is_the_one_of_the_obvious_way', () => {
  let bounded = 0
  for (let seed = 1; seed <= 300; seed++) {
    const random = new SeededRandom(seed)
    const event = (): LifeEvent | undefined =>
      random.chance(0.2)
        ? undefined
        : { ...undated(), year: random.chance(0.6) ? null : random.between(1, 60) * 20 - 401 }
    const persons: Record<string, SmallTreePerson> = {}
    for (let at = 0; at < 12; at++) {
      persons[`p${at}`] = { born: event(), died: event() }
      // Later ones are the parents, and some links close a cycle.
      const parent = () =>
        `p${random.chance(0.1) ? random.between(0, 11) : Math.min(11, at + 1 + random.between(0, 3))}`
      const [father, mother] = [parent(), parent()]
      if (father !== `p${at}`) persons[`p${at}`].father = father
      if (mother !== `p${at}` && mother !== father) persons[`p${at}`].mother = mother
    }
    const graph = buildTreeGraph(familyOf(persons))
    for (const [row, { birth, death }] of graph.persons.entries()) {
      const year = slowBirthYear(graph, row)
      if (birth?.year === null) {
        assert.equal(latestUndatedYear(graph, birth), year, `birth in seed ${seed}`)
      }
      if (death?.year === null) {
        const last = year === null ? null : yearsAfter(year, LONGEST_ASSUMED_LIFE)
        assert.equal(latestUndatedYear(graph, death), last, `death in seed ${seed}`)
      }
      if (year !== null) bounded++
    }
  }
  assert.ok(bounded > 1000)
})

/** The shape of the largest tree known, with a spine of 270 generations. */
const LARGE = {
  ...{ seed: 5, personCount: 35_000, depth: 24, spineLength: 270, placeCount: 2000 },
  ...{ collapseRate: 0.2, siblingRate: 0, realShape: true, twoSurnames: true, undatedRate: 0.4 },
}

test('test_the_bounds_of_35_000_persons_and_a_million_places_stay_within_their_budget', (t) => {
  const tree = syntheticTree(LARGE)
  // All in one late land: the most expensive answer for every event.
  for (const place of tree.places) place.countryCode = 'BR'
  // And everybody without a date has a place, which the generator leaves out.
  for (const [at, person] of tree.persons.entries()) {
    person.birth ??= undated(tree.places[at % tree.places.length].id)
    person.death ??= undated(tree.places[at % tree.places.length].id)
  }
  const graph = buildTreeGraph(tree)
  const events = graph.persons.flatMap(({ birth, death }) => [birth, death])
  const someone = graph.persons.find(({ birth }) => birth?.year === null && birth.placeId)!.birth!
  let doubtful = 0
  const { bounds, places } = cpuMsInTurns(7, () => {
    // A graph of its own each time, or it would remember the bounds.
    const fresh = { ...graph }
    return {
      bounds: () => latestUndatedYear(fresh, someone),
      places: () => {
        for (let asked = 0; asked < 1_000_000; asked++) {
          if (eventPlace(fresh, events[asked % events.length])?.countryCode === null) doubtful++
        }
      },
    }
  })

  t.diagnostic(`bounds ${bounds[0].toFixed(1)} ms, a million places ${places[0].toFixed(0)} ms`)
  assert.ok(doubtful > 0)
  assert.ok(bounds[0] <= 60, `bounds: ${bounds.map(Math.round).join(', ')} ms`)
  assert.ok(places[0] <= 600, `places: ${places.map(Math.round).join(', ')} ms`)
})
