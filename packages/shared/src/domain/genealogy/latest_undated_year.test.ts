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
import type { LifeEvent, ParentLineage, ParentLink, TreeData, TreeGraph } from './tree_graph.ts'

const country = (id: string) => ({ id, name: `Quarzel ${id}`, countryCode: id, lat: 0, lng: 0 })
const PLACES = ['BR', 'AU', 'ES'].map(country)
const undated = (placeId = 'BR') => smallEvent(null, placeId)

function familyOf(persons: Record<string, SmallTreePerson>, links: ParentLink[] = []): TreeData {
  return smallTree(persons, { places: PLACES, links })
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

/** `child`, born in 1200, has a father already; `old` is one more, undated and in Brazil. */
function birthThrough(lineage: ParentLineage, preferred = false) {
  const link = { childId: 'child', parentId: 'old', role: 'father', lineage, preferred } as const
  const described: Record<string, SmallTreePerson> = {
    child: { born: 1200, ...(!preferred && { father: 'dad' }) },
    old: { born: undated() },
  }
  return standings(familyOf(described, [link]), 'old').birth
}

test('test_a_parent_whom_ancestry_does_not_follow_was_born_before_the_child_too', () => {
  assert.equal(birthThrough('biological'), 'out_of_its_time')
  assert.equal(birthThrough('unknown'), 'out_of_its_time')
})

test('test_a_step_or_an_adoptive_parent_is_not_bounded_by_the_child', () => {
  for (const lineage of ['step', 'adoptive'] as const) {
    assert.equal(birthThrough(lineage), 'recorded')
    // Not even when ancestry follows the link.
    assert.equal(birthThrough(lineage, true), 'recorded')
  }
})

test('test_an_alternate_link_bounds_where_a_late_date_ends_the_line_of_ancestry', () => {
  // Ancestry reaches `old` through `late` only, whose recorded year says nothing of 1200.
  const tree = familyOf(
    {
      me: { father: 'late', born: 1950 },
      late: { father: 'old', born: 1700 },
      old: { born: undated() },
      early: { father: 'other', born: 1200 },
    },
    [{ childId: 'early', parentId: 'old', role: 'father', lineage: 'biological', preferred: false }]
  )
  assert.equal(standings(tree, 'old').birth, 'out_of_its_time')
})

test('test_a_cycle_through_an_alternate_link_ends_and_keeps_the_line_of_ancestry', () => {
  // `a` is a child of `old`, and by the alternate link their parent as well.
  const tree = familyOf(
    {
      old: { father: 'elder', born: undated() },
      a: { father: 'old' },
      child: { father: 'a', born: 1200 },
      elder: { born: undated() },
    },
    [{ childId: 'old', parentId: 'a', role: 'father', lineage: 'biological', preferred: false }]
  )
  assert.equal(buildTreeGraph(tree).cycleWarnings.length, 0)
  assert.equal(standings(tree, 'old').birth, 'out_of_its_time')
  assert.equal(standings(tree, 'elder').birth, 'out_of_its_time')
})

test('test_a_link_cut_for_closing_a_cycle_bounds_nobody', () => {
  // The step link stays, so nothing else would stop the one that was cut.
  const tree = familyOf({ old: { born: undated() }, child: { father: 'old', born: 1200 } }, [
    { childId: 'old', parentId: 'child', role: 'father', lineage: 'step', preferred: true },
  ])
  const [{ cutLink }] = buildTreeGraph(tree).cycleWarnings
  assert.deepEqual([cutLink.childId, cutLink.parentId], ['child', 'old'])
  assert.equal(standings(tree, 'old').birth, 'recorded')
})

/** The obvious way: ask every child again each time. Only for small trees without cycles. */
function slowBirthYear(graph: TreeGraph, links: readonly ParentLink[], id: string): number | null {
  const { birth, death } = graph.persons[graph.indexById.get(id)!]
  if (birth !== null && birth.year !== null) return latestYear(birth)
  const bounds = [
    death && latestYear(death),
    ...links
      .filter(({ parentId, lineage }) => parentId === id && !/adoptive|step/.test(lineage))
      .map(({ childId }) => {
        const year = slowBirthYear(graph, links, childId)
        return year === null ? null : yearsBefore(year, YOUNGEST_PARENT_AGE)
      }),
  ].filter((year) => year !== null)
  return bounds.length === 0 ? null : Math.min(...bounds)
}

/** Twelve persons and links of every kind. With `cyclic` some of them close cycles. */
function randomFamily(seed: number, cyclic: boolean): TreeData {
  const random = new SeededRandom(seed)
  const event = (): LifeEvent | undefined =>
    random.chance(0.2)
      ? undefined
      : { ...undated(), year: random.chance(0.6) ? null : random.between(1, 60) * 20 - 401 }
  const persons: Record<string, SmallTreePerson> = {}
  const links: ParentLink[] = []
  for (let at = 0; at < 12; at++) {
    persons[`p${at}`] = { born: event(), died: event() }
    for (const role of ['father', 'mother', 'father', 'unknown'] as const) {
      // Later ones are the parents.
      const isBack = cyclic && random.chance(0.1)
      const parent = isBack ? random.between(0, 11) : at + 1 + random.between(0, 3)
      if (parent > 11 || parent === at || random.chance(0.3)) continue
      const lineages = ['biological', 'unknown', 'adoptive', 'step'] as const
      links.push({
        ...{ childId: `p${at}`, parentId: `p${parent}`, role },
        ...{ lineage: lineages[random.between(0, 3)], preferred: random.chance(0.6) },
      })
    }
  }
  // Either way round, so that the order of the persons says nothing.
  const tree = familyOf(persons, links)
  return { ...tree, persons: seed % 2 === 0 ? tree.persons : [...tree.persons].reverse() }
}

test('test_every_bound_is_the_one_of_the_obvious_way', () => {
  let bounded = 0
  for (let seed = 1; seed <= 300; seed++) {
    const graph = buildTreeGraph(randomFamily(seed, false))
    for (const { id, birth, death } of graph.persons) {
      const year = slowBirthYear(graph, graph.tree.parentLinks, id)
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

test('test_with_cycles_nobody_is_bounded_less_than_by_the_links_of_ancestry', () => {
  let [cycles, compared] = [0, 0]
  for (let seed = 1; seed <= 300; seed++) {
    const graph = buildTreeGraph(randomFamily(seed, true))
    const left = new Set([
      ...graph.cycleWarnings.map(({ cutLink }) => cutLink),
      ...[...graph.alternateParentLinks.values()].flat(),
    ])
    cycles += graph.cycleWarnings.length
    const followed = graph.tree.parentLinks.filter((link) => !left.has(link))
    for (const { id, birth } of graph.persons) {
      const year = slowBirthYear(graph, followed, id)
      if (birth?.year !== null || year === null) continue
      assert.ok(latestUndatedYear(graph, birth)! <= year, `birth in seed ${seed}`)
      compared++
    }
  }
  assert.ok(cycles > 50 && compared > 300, `${cycles} cycles, ${compared} compared`)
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
