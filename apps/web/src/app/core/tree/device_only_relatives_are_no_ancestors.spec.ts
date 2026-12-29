import type { TreeData } from '@monkiroots/shared'
import {
  descendantOf,
  RECORDED_CHILD,
  withRecordedChild,
  type OutsideCase,
} from '../../../testing/descendants-of'
import { askedBy, everyAnswer } from '../../../testing/every-answer'
import { fictionalFamily, fictionalSnapshot } from '../../../testing/fictional-family'
import { mixedFamily } from '../../../testing/mixed-family'
import { DEVICE_VIEWER_ID, deviceOnlyKind } from '../../domain/tree/device_only_person'
import { TreeQueryEngine } from './tree_query_engine'

/**
 * The oracle for whoever looks at a tree that does not have them, one, two or three steps
 * below a person P of it (and, when they said so, below P's partner as well):
 *
 * - one step below, every answer is the one that a record of a child of P would get,
 *   less what only a record adds: it is no person of the tree, and nothing is "not known"
 *   of it;
 * - two and three steps below, every number is the one of the child, a generation or two
 *   further up: P is an ancestor at that distance, with P's own ancestors, and the
 *   relatives in between add nothing. They are no known ancestors and no ancestors whose
 *   data is missing.
 */
type Answers = Map<string, unknown>
type Row = Record<string, unknown>

const parentsOf = (tree: TreeData, id: string) =>
  tree.parentLinks.filter((link) => link.childId === id && link.preferred)

function caseOf(tree: TreeData, personId: string, withPartner: boolean): OutsideCase {
  const person = tree.persons.find(({ id }) => id === personId)!
  const child = tree.parentLinks.find((link) => link.parentId === personId && link.preferred)
  const partner = child && parentsOf(tree, child.childId).find((link) => link.parentId !== personId)
  if (withPartner && !partner) throw new Error(`${personId} has nobody beside them`)
  const role = person.gender === 'female' ? 'mother' : 'father'
  return { personId, role, partnerId: withPartner ? partner!.parentId : null }
}

const FAMILIES: [string, TreeData, [string, boolean][]][] = [
  [
    'the fictional family',
    fictionalFamily(),
    [
      ['dad', true],
      ['dad', false],
      ['grandpa', true],
      ['root', false],
    ],
  ],
  ...[3, 11].map((seed): [string, TreeData, [string, boolean][]] => {
    const tree = mixedFamily(seed)
    const [first, second] = parentsOf(tree, tree.rootPersonId).map((link) => link.parentId)
    return [
      `mixed family ${seed}`,
      tree,
      [
        [first, true],
        [second, false],
        [tree.rootPersonId, false],
      ],
    ]
  }),
]

const CASES = FAMILIES.flatMap(([family, tree, outside]) =>
  outside.map(([personId, withPartner]) => ({
    name: `${family}, below ${personId}${withPartner ? ' and partner' : ''}`,
    tree,
    outside: caseOf(tree, personId, withPartner),
  }))
)

const answersFrom = (tree: TreeData, outside: OutsideCase, steps: 1 | 2 | 3) =>
  everyAnswer(
    askedBy(new TreeQueryEngine(fictionalSnapshot(tree)), descendantOf(outside, steps)),
    DEVICE_VIEWER_ID,
    tree.persons.map(({ id }) => id)
  )

/** The answer of a kind that is asked once, and the first page of one that is asked page by page. */
const one = (answers: Answers, kind: string): unknown => {
  const found = [...answers].find(([asked]) => asked.split(' ')[0] === kind)
  if (found === undefined) throw new Error(`no answer of the kind ${kind}`)
  return found[1]
}
const all = (answers: Answers, kind: string) =>
  [...answers].filter(([asked]) => asked.split(' ')[0] === kind)

/** A number for each generation above the viewer; one that an answer leaves out is nothing known. */
function byGeneration(rows: unknown, fields: readonly string[]): Map<number, string> {
  const series = new Map<number, string>()
  for (const row of rows as Row[]) {
    const generation = row['generation'] as number
    if (generation > 0) series.set(generation, JSON.stringify(fields.map((field) => row[field])))
  }
  return series
}

/** The same numbers a few generations further up, and nothing at all below them. */
function further(series: Map<number, string>, shift: number, nothing: string): Map<number, string> {
  const moved = new Map<number, string>()
  for (let generation = 1; generation <= shift; generation++) moved.set(generation, nothing)
  for (const [generation, value] of series) moved.set(generation + shift, value)
  return moved
}

/** Rows that say nothing is known are the same as no rows. */
function withoutNothing(series: Map<number, string>, nothing: string): [number, string][] {
  return [...series].filter(([, value]) => value !== nothing).sort(([a], [b]) => a - b)
}

/** Each list of rows by generation, the fields that count somebody, and what they say of nobody. */
const SERIES: [
  kind: string,
  rows: (answer: never) => unknown,
  fields: string[],
  nothing: unknown[],
][] = [
  [
    'completeness',
    ({ generations }: { generations: Row[] }) => generations,
    ['knownAncestors'],
    [0],
  ],
  [
    'pedigreeCollapse',
    ({ generations }: { generations: Row[] }) => generations,
    ['filledPositions', 'distinctPersons'],
    ['0n', 0],
  ],
  ['lineEnds', ({ generations }: { generations: Row[] }) => generations, ['known'], [0]],
  ['cardGenerations', (rows: Row[]) => rows, ['known'], [0]],
  [
    'journey',
    ({ rows }: { rows: Row[] }) => rows,
    ['known', 'located', 'countries', 'year', 'isLegend'],
    [0, 0, [], null, false],
  ],
  [
    'surnameGenerations',
    (rows: Row[]) => rows,
    ['ancestors', 'withSurname', 'distinct', 'unshared'],
    [0, 0, 0, 0],
  ],
]

/** What an answer says of all the ancestors together: the same however far below them the viewer is. */
const TOTALS: [kind: string, said: (answer: never) => unknown][] = [
  [
    'summary',
    ({ personCount, stats }: { personCount: number; stats: Row }) => [
      personCount,
      { ...stats, deepestGeneration: null },
    ],
  ],
  ['pedigreeCollapse', ({ repeatedAncestors }: Row) => repeatedAncestors],
  [
    'completeness',
    ({ ends }: { ends: Row[] }) =>
      ends.map(({ personId, missing }) => `${String(personId)} ${String(missing)}`).sort(),
  ],
  ['lineEnds', ({ ends, halfOpen }: Row) => [ends, halfOpen]],
  [
    'timeline',
    ({ range, undated, periods }: { range: unknown; undated: number; periods: Row[] }) => [
      range,
      undated,
      periods.map(({ from, total }) => [from, total]),
    ],
  ],
  [
    'origins',
    ({ whole, centuries, undated, unplaced }: Row) => [whole, centuries, undated, unplaced],
  ],
  ['cardOrigins', (answer: unknown) => answer],
  [
    'surnameRanking',
    ({ totals, rows }: { totals: unknown; rows: Row[] }) => [
      totals,
      rows.map(({ surname, ancestors, centuries, countryCode, longestThread }) => [
        ...[surname, ancestors, centuries, countryCode, longestThread],
      ]),
    ],
  ],
  ['sky', ({ magnitudes }: { magnitudes: unknown[] }) => magnitudes.length],
  ['cardSky', ({ ancestors }: Row) => ancestors],
  ['cardNumbers', (answer: Row | null) => answer && { ...answer, generations: null }],
  ['facts', (facts: Row[]) => facts.filter(({ kind }) => !BY_DISTANCE.has(kind as string))],
  ['journey', ({ countryCodes }: Row) => countryCodes],
]

/** The facts that count generations from the viewer, or name a grandparent: they change with the distance. */
const BY_DISTANCE = new Set(['known_ancestors_by_generation', 'deepest_line_by_grandparent'])

/** The answers that draw the way up from the viewer, where a relative in between has a place. */
const DRAWN = new Set(['familyTree', 'ancestorFan', 'longestLines', 'lifeLine', 'person'])

describe.each(CASES)('whoever a tree does not have: $name', ({ tree, outside }) => {
  const child = answersFrom(tree, outside, 1)

  it('test_a_child_outside_the_tree_gets_the_answers_of_a_recorded_child_less_what_a_record_adds', () => {
    const recorded = withRecordedChild(tree, outside)
    const real = everyAnswer(
      new TreeQueryEngine(fictionalSnapshot(recorded)),
      RECORDED_CHILD,
      tree.persons.map(({ id }) => id)
    )
    const asRecorded = (answer: unknown) =>
      JSON.parse(JSON.stringify(answer ?? null).replaceAll(DEVICE_VIEWER_ID, RECORDED_CHILD))

    for (const [asked, answer] of child) {
      const kind = asked.split(' ')[0]
      const theirs = real.get(asked.replaceAll(DEVICE_VIEWER_ID, RECORDED_CHILD)) as never
      const mine = asRecorded(answer) as never
      // The nearest persons do not list whoever asks, and a record of the tree is one of them.
      if (kind === 'nearest') continue
      const [said, expected] = withoutTheRecord(kind, mine, theirs, outside)
      expect(said, asked).toEqual(expected)
    }
  })

  it.each([2, 3] as const)(
    'test_%i_steps_below_every_number_is_that_of_the_child_further_up_and_the_relatives_in_between_add_nothing',
    (steps) => {
      const shift = steps - 1
      const answers = answersFrom(tree, outside, steps)

      for (const [kind, said] of TOTALS) {
        expect(said(one(answers, kind) as never), kind).toEqual(said(one(child, kind) as never))
      }
      for (const [kind, rows, fields, nothing] of SERIES) {
        const none = JSON.stringify(nothing)
        const theirs = further(byGeneration(rows(one(child, kind) as never), fields), shift, none)
        const mine = byGeneration(rows(one(answers, kind) as never), fields)
        expect(withoutNothing(mine, none), kind).toEqual(withoutNothing(theirs, none))
      }
      const deepest = (from: Answers) =>
        (one(from, 'summary') as { stats: { deepestGeneration: number } }).stats.deepestGeneration
      expect(deepest(answers)).toBe(deepest(child) + shift)
      const line = (from: Answers) =>
        (one(from, 'feedFacts') as Row[]).find(({ kind }) => kind === 'deepest_line_by_grandparent')
      if (line(child) !== undefined) {
        expect(line(answers)?.['generations']).toBe((line(child)!['generations'] as number) + shift)
      }
      const reached = (from: Answers) => (one(from, 'cardNumbers') as Row | null)?.['generations']
      if (reached(child) !== undefined) {
        expect(reached(answers)).toBe((reached(child) as number) + shift)
      }
    }
  )

  it.each([2, 3] as const)(
    'test_%i_steps_below_the_fan_of_a_card_has_the_places_of_the_child_further_up_and_none_in_between',
    (steps) => {
      const { line } = descendantOf(outside, steps)
      const way = line.slice(0, -1).map((step) => (step === 'father' ? '0' : '1'))
      const fan = (from: Answers) =>
        one(from, 'cardFan') as { known: number[]; generations: number }
      const mine = fan(answersFrom(tree, outside, steps))
      const expected = fan(child)
        .known.map((place) => Number.parseInt(`1${way.join('')}${place.toString(2).slice(1)}`, 2))
        .filter((place) => place < 2 ** 8)

      expect(mine.known).toEqual(expected.sort((a, b) => a - b))
    }
  )

  it.each([2, 3] as const)(
    'test_%i_steps_below_a_relative_in_between_is_in_no_answer_but_those_that_draw_the_way_up',
    (steps) => {
      for (const [asked, answer] of answersFrom(tree, outside, steps)) {
        if (DRAWN.has(asked.split(' ')[0])) continue
        const ids = JSON.stringify(answer).match(/ device:[a-z0-9:]+/g) ?? []
        expect(
          ids.filter((id) => deviceOnlyKind(id) === 'between'),
          asked
        ).toEqual([])
      }
    }
  )

  it.each([1, 2, 3] as const)(
    'test_%i_steps_below_the_viewer_is_nobody_whose_line_ends_or_whose_data_is_missing',
    (steps) => {
      const answers = answersFrom(tree, outside, steps)
      const { ends } = one(answers, 'completeness') as { ends: { personId: string }[] }

      expect(ends.filter(({ personId }) => deviceOnlyKind(personId) !== null)).toEqual([])
      for (const [asked, page] of all(answers, 'lineEndsPage')) {
        const { rows } = page as { rows: { id: string }[] }
        expect(
          rows.filter(({ id }) => deviceOnlyKind(id) !== null),
          asked
        ).toEqual([])
      }
    }
  )
})

/**
 * What a record of a child adds to an answer, which a viewer of the device does not: it is
 * one more person of the tree, alive and without a source, and where it has one parent
 * only the tree stops at it on the other side. That other side is a gap of the tree for a
 * record, which somebody may fill, and a place outside the tree for whoever is no record.
 */
function withoutTheRecord(
  kind: string,
  mine: never,
  theirs: never,
  { role, partnerId }: OutsideCase
): [unknown, unknown] {
  /** The parent that the record lacks, when it has one only. */
  const lacks = partnerId !== null ? null : role === 'father' ? 'mother' : 'father'
  const outside = (missing: unknown, isOnThatSide: boolean) =>
    missing === 'person' && isOnThatSide ? 'outside' : missing
  if (kind === 'summary') {
    const { personCount, stats } = theirs as { personCount: number; stats: Row }
    const byReliability = stats['byReliability'] as Record<string, number>
    return [
      mine,
      {
        ...(theirs as Row),
        personCount: personCount - 1,
        stats: {
          ...stats,
          livingPersons: (stats['livingPersons'] as number) - 1,
          byReliability: { ...byReliability, unsourced: byReliability['unsourced'] - 1 },
        },
      },
    ]
  }
  if (kind === 'completeness') {
    const { ends } = theirs as { ends: { personId: string }[] }
    return [
      mine,
      { ...(theirs as Row), ends: ends.filter((end) => end.personId !== RECORDED_CHILD) },
    ]
  }
  if (kind === 'surnameThreads') {
    // The thread of the viewer says why it has no surname: a record of somebody alive, or nobody of the tree.
    const reason = (threads: Row[]) =>
      threads.map((thread) =>
        thread['owner'] === 'viewer' ? { ...thread, missing: null } : thread
      )
    const theirGaps = (theirs as Row[]).map((thread) => ({
      ...thread,
      missing: outside(thread['missing'], lacks !== null && `${thread['owner']}`.startsWith(lacks)),
    }))
    return [reason(mine), reason(theirGaps)]
  }
  if (kind === 'familyTree') {
    const drawn = theirs as { slots: Row[] }
    // The parent that the record lacks is a gap beside the other; for "you" it is no gap.
    const slots = drawn.slots.map((slot) =>
      slot['kind'] === 'unknown' && slot['child'] === 0 ? { ...slot, kind: 'outside' } : slot
    )
    return [mine, { ...drawn, slots }]
  }
  if (kind === 'surnameOrder') {
    const order = theirs as { surnames: Row[]; hasGapsToFill: boolean }
    // In the traditional order the first step up is the lowest bit of the position: 0 is the father.
    const surnames = order.surnames.map((entry, position) => ({
      ...entry,
      missing: outside(entry['missing'], lacks === (position % 2 === 0 ? 'father' : 'mother')),
    }))
    const hasGapsToFill =
      surnames.length === 0
        ? order.hasGapsToFill
        : surnames.some(({ missing }) => missing !== null && missing !== 'outside')
    return [mine, { ...order, surnames, hasGapsToFill }]
  }
  return [mine, theirs]
}
