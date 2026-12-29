import type { GrandparentBranch } from '@monkiroots/shared'
import type { TreeQuery, TreeQueryKind } from '../app/core/tree/tree_queries'
import type { TreeQueryEngine } from '../app/core/tree/tree_query_engine'
import type { DescendantViewer } from '../app/domain/tree/descendant_viewer'
import { DEVICE_VIEWER_ID } from '../app/domain/tree/device_only_person'

const BRANCHES: GrandparentBranch[] = [
  ...(['fathersFather', 'fathersMother', 'mothersFather', 'mothersMother'] as const),
]
const UNTIL_YEAR = 2026
const GENERATIONS = 8

/** The engine as the worker hears a viewer the tree does not have. */
export function askedBy(engine: TreeQueryEngine, viewerDescends: DescendantViewer) {
  return {
    answer: <K extends TreeQueryKind>(query: TreeQuery<K>) =>
      engine.answer<K>({ ...query, viewerId: DEVICE_VIEWER_ID, viewerDescends }),
  } as Pick<TreeQueryEngine, 'answer'>
}

/** An answer as a message carries it, with the numbers too long for one written out. */
export function plain(answer: unknown): unknown {
  const text = JSON.stringify(answer, (_, value: unknown) =>
    typeof value === 'bigint'
      ? `${value}n`
      : value instanceof Map
        ? [...(value as Map<unknown, unknown>)]
        : value instanceof Set
          ? [...(value as Set<unknown>)]
          : ArrayBuffer.isView(value)
            ? Array.from(value as unknown as ArrayLike<number>)
            : value
  )
  return text === undefined ? null : (JSON.parse(text) as unknown)
}

/**
 * What every page asks about a tree for one viewer, by what was asked: every kind of
 * question that counts, lists or draws ancestors, with the pages of each list. A kind that
 * refuses says so in the place of its answer.
 */
export function everyAnswer(
  engine: Pick<TreeQueryEngine, 'answer'>,
  viewerId: string,
  personIds: readonly string[]
): Map<string, unknown> {
  const answers = new Map<string, unknown>()
  const ask = <K extends TreeQueryKind>(kind: K, asks: Omit<TreeQuery<K>, 'kind' | 'viewerId'>) => {
    const query = { ...asks, kind, viewerId } as unknown as TreeQuery<K>
    const name = `${kind} ${JSON.stringify(asks)}`
    try {
      const answer = engine.answer(query)
      answers.set(name, plain(answer))
      return answer
    } catch (error) {
      answers.set(name, `refused: ${(error as Error).name}`)
      return undefined
    }
  }
  for (const kind of ['summary', 'facts', 'feedFacts', 'grandparentReach'] as const) ask(kind, {})
  for (const kind of ['completeness', 'pedigreeCollapse', 'lineEnds', 'origins'] as const) {
    ask(kind, {})
  }
  for (const kind of ['surnameThreads', 'surnameGenerations', 'sky', 'cardGenerations'] as const) {
    ask(kind, {})
  }
  for (const kind of ['cardNumbers', 'cardOrigins', 'cardFan', 'cardSky', 'cardFacts'] as const) {
    ask(kind, {})
  }
  for (const ranking of ['total', 'documented'] as const) {
    ask('longestLines', { ranking, limit: 5 })
    for (const branch of BRANCHES) ask('cardLine', { branch, ranking })
  }
  ask('nearest', { limit: 8 })
  ask('persons', { personIds })
  ask('ancestorFan', { generations: GENERATIONS })
  for (const list of ['ends', 'halfOpen'] as const) {
    for (const branch of [null, ...BRANCHES]) ask('lineEndsPage', { list, branch, page: 0 })
  }
  const timeline = ask('timeline', { untilYear: UNTIL_YEAR })
  for (const { from } of timeline?.periods ?? []) {
    ask('aliveInYear', { untilYear: UNTIL_YEAR, year: from, page: 0 })
    ask('cardTimeline', { untilYear: UNTIL_YEAR, year: from })
  }
  for (const branch of BRANCHES) ask('lifeLine', { untilYear: UNTIL_YEAR, branch })
  for (const { countryCode } of ask('origins', {})?.whole.countries ?? []) {
    ask('bornInCountry', { countryCode, century: null, page: 0 })
  }
  for (const level of [2, 3, 4, 5] as const) {
    ask('surnameOrder', { level })
    ask('cardSurnames', { level })
  }
  for (const page of [0, 1]) {
    for (const { key } of ask('surnameRanking', { text: null, page })?.rows ?? []) {
      ask('surnameCarriers', { key, page: 0 })
      ask('cardSurname', { key })
    }
  }
  const sky = ask('sky', {})
  for (let star = 0; star < (sky?.magnitudes.length ?? 0); star++) ask('skyStar', { star })
  for (const [constellation] of (sky?.constellations ?? []).entries()) {
    for (let generation = 1; generation <= GENERATIONS; generation++) {
      ask('skyPersons', { constellation, generation, page: 0 })
    }
  }
  ask('familyTree', { focusId: viewerId, generations: GENERATIONS, open: [] })
  const whole = { branch: null, follow: null }
  const journey = ask('journey', whole)
  for (const { generation, countries } of journey?.rows ?? []) {
    ask('journeyStep', { ...whole, generation })
    for (const { countryCode } of countries) {
      ask('journeyPersons', { ...whole, generation, countryCode, page: 0 })
    }
  }
  for (const personId of personIds) {
    ask('person', { personId })
    ask('cardAncestor', { personId })
  }
  return answers
}
