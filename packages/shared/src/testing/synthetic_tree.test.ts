import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  ancestorGenerations,
  buildTreeGraph,
  cutCycles,
  isPlacedOutOfItsTime,
  pedigreeCollapse,
  treeStats,
} from '../index.ts'
import type { TreeData } from '../index.ts'
import { syntheticTree } from './synthetic_tree.ts'

const statsOf = (tree: TreeData) => treeStats(buildTreeGraph(tree), tree.rootPersonId)

test('test_the_same_seed_gives_the_same_tree', () => {
  assert.deepEqual(syntheticTree({ seed: 7 }), syntheticTree({ seed: 7 }))
  assert.notDeepEqual(syntheticTree({ seed: 7 }), syntheticTree({ seed: 8 }))
})

for (const personCount of [1, 2, 50, 3000]) {
  test(`test_the_tree_has_exactly_the_persons_asked_for (${personCount})`, () => {
    const { persons } = syntheticTree({ personCount, spineLength: 30 })
    assert.equal(persons.length, personCount)
    assert.equal(new Set(persons.map(({ id }) => id)).size, personCount)
  })
}

test('test_the_wide_part_has_the_depth_asked_for', () => {
  assert.equal(statsOf(syntheticTree({ personCount: 2000, depth: 15 })).deepestGeneration, 15)
})

test('test_the_spine_reaches_its_length_and_runs_into_bce_years', () => {
  const stats = statsOf(syntheticTree({ personCount: 1000, spineLength: 100, undatedRate: 0 }))
  assert.equal(stats.deepestGeneration, 100)
  assert.ok(stats.earliest!.year < -500)
})

test('test_no_event_happens_in_the_year_zero', () => {
  const { persons, couples } = syntheticTree({ personCount: 3000, spineLength: 200 })
  const events = [
    ...persons.flatMap(({ birth, death }) => [birth, death]),
    ...couples.map(({ marriage }) => marriage),
  ]
  assert.ok(events.every((event) => event?.year !== 0))
})

test('test_the_collapse_rate_decides_whether_ancestors_repeat', () => {
  const repeated = (collapseRate: number) => {
    const tree = syntheticTree({ collapseRate, personCount: 1000 })
    return pedigreeCollapse(buildTreeGraph(tree), tree.rootPersonId).repeatedAncestors.length
  }
  assert.equal(repeated(0), 0)
  assert.ok(repeated(0.3) > 100)
})

test('test_collapse_joins_lines_of_different_length', () => {
  const tree = syntheticTree({ collapseRate: 0.3, personCount: 1000 })
  const spans = [...ancestorGenerations(buildTreeGraph(tree), tree.rootPersonId).values()]
  assert.ok(spans.some(({ min, max }) => min < max))
})

test('test_a_tree_has_the_cycles_asked_for_and_none_by_default', () => {
  const followed = (cycles: number) =>
    syntheticTree({ cycles }).parentLinks.filter(({ preferred }) => preferred)
  assert.deepEqual(cutCycles(followed(0)).warnings, [])
  assert.ok(cutCycles(followed(3)).warnings.length >= 3)
  assert.equal(followed(3).length, followed(0).length + 3)
})

test('test_the_details_are_as_frequent_as_asked_and_change_nothing_else', () => {
  const plain = syntheticTree({ personCount: 2000 })
  const detailed = syntheticTree({
    personCount: 2000,
    titledRate: 0.4,
    occupationRate: 0.15,
    otherNameRate: 0.3,
  })
  const share = (list: 'titles' | 'occupations' | 'otherNames') =>
    detailed.persons.filter((person) => person[list]!.length > 0).length / 2000
  assert.ok(Math.abs(share('titles') - 0.4) < 0.05)
  assert.ok(Math.abs(share('occupations') - 0.15) < 0.05)
  assert.ok(Math.abs(share('otherNames') - 0.3) < 0.05)
  const without = detailed.persons.map((person) => ({
    ...person,
    titles: [],
    occupations: [],
    otherNames: [],
  }))
  assert.deepEqual({ ...detailed, persons: without }, plain)
})

test('test_too_many_cycles_for_the_tree_are_rejected', () => {
  assert.throws(() => syntheticTree({ personCount: 3, cycles: 5 }), RangeError)
})

test('test_the_tree_has_undated_persons_alternate_parents_and_both_kinds_of_places', () => {
  const { persons, parentLinks, places } = syntheticTree({ personCount: 1000 })
  assert.ok(persons.some(({ birth, death }) => birth === null && death === null))
  assert.ok(parentLinks.some(({ preferred }) => !preferred))
  assert.ok(places.some(({ lat }) => lat === null))
  assert.ok(places.some(({ lat }) => lat !== null))
})

test('test_the_youngest_generations_are_living_and_have_not_died', () => {
  const tree = syntheticTree({ livingGenerations: 2 })
  const living = tree.persons.filter((person) => person.living)
  assert.equal(tree.persons[0].living, true)
  assert.ok(living.length >= 3)
  assert.ok(living.every(({ birth, death }) => birth !== null && death === null))
  assert.ok(syntheticTree({ livingGenerations: 0 }).persons.every((person) => !person.living))
})

test('test_the_sibling_rate_adds_persons_who_are_not_ancestors', () => {
  const others = (siblingRate: number) => {
    const tree = syntheticTree({ personCount: 1000, depth: 20, siblingRate })
    return tree.persons.length - 1 - statsOf(tree).distinctAncestors
  }
  assert.equal(others(0), 0)
  assert.ok(others(0.2) >= 200)
})

test('test_two_surnames_change_the_surnames_and_nothing_else', () => {
  const options = { personCount: 3000, depth: 25, spineLength: 40 }
  const plain = syntheticTree(options)
  const named = syntheticTree({ ...options, twoSurnames: true })
  const withoutNames = (tree: TreeData) => ({
    ...tree,
    persons: tree.persons.map((person) => ({ ...person, surname: '', displayName: '' })),
  })
  const having = (is: (surname: string) => boolean) =>
    named.persons.filter(({ surname }) => is(surname)).length

  assert.deepEqual(withoutNames(named), withoutNames(plain))
  assert.deepEqual(named, syntheticTree({ ...options, twoSurnames: true }))
  assert.ok(having((surname) => surname === '') > 100)
  assert.ok(having((surname) => /(?:^| )de la /.test(surname)) > 50)
  assert.ok(having((surname) => surname !== '' && surname === surname.toUpperCase()) > 5)
  assert.ok(having((surname) => /^de .* \d+$/.test(surname)) > 100)
})

test('test_a_tree_can_have_an_ancestor_in_a_place_out_of_its_time', () => {
  const options = { depth: 6, spineLength: 60, collapseRate: 0 }
  const plain = syntheticTree(options)
  const tree = syntheticTree({ ...options, placeOutOfItsTime: true })
  const graph = buildTreeGraph(tree)
  const misplaced = tree.persons.filter(({ birth }) => isPlacedOutOfItsTime(graph, birth))

  assert.deepEqual(
    misplaced.map(({ displayName }) => displayName),
    ['Vexador Zandrobar']
  )
  assert.equal(tree.persons.length, plain.persons.length)
  assert.deepEqual(tree.places.slice(0, -1), plain.places)
  assert.throws(() => syntheticTree({ depth: 3, placeOutOfItsTime: true }), RangeError)
})
