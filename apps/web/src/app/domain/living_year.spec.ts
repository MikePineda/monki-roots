import {
  centuryOf,
  GRANDPARENT_BRANCH_NAMES,
  redactLiving,
  type LivingPolicy,
  type TreeData,
} from '@monkiroots/shared'
import { smallTree } from '@monkiroots/shared/testing'
import { fictionalSnapshot } from '../../testing/fictional-family'
import { mixedFamily } from '../../testing/mixed-family'
import { TreeQueryEngine } from '../core/tree/tree_query_engine'
import type { TreeQuery, TreeQueryInput, TreeQueryKind } from '../core/tree/tree_queries'
import type {
  SurnameCarriersPage,
  SurnameRanking,
  SurnameThreadView,
} from '../core/tree/tree_view_models'
import type { HistoryEvent } from './history/history_event'
import { CARD_SURNAME_LEVELS } from './sharing/card_surname_level'
import { SURNAME_LEVELS } from './surnames/surname_order'
import { threadRows } from './thread/thread_rows'
import type { AncestorFan } from './tree/ancestor_fan'
import { personLine } from './tree/person_line'

/** What the server sends under its default policy. */
function served(tree: TreeData) {
  const engine = new TreeQueryEngine(fictionalSnapshot(redactLiving(tree, 'name_only')))
  return <K extends TreeQueryKind>(kind: K, input: TreeQueryInput<K>) =>
    engine.answer<K>({ ...input, kind, viewerId: tree.rootPersonId } as unknown as TreeQuery<K>)
}

const history: HistoryEvent[] = [
  { id: 'a', year: 1975, region: 'world', title: 'Something' },
  { id: 'b', year: 1945, region: 'world', title: 'Something before' },
]

describe('the years of the living', () => {
  it('test_the_thread_never_dates_a_living_person', () => {
    // The child died, so the year of the living parent can be guessed.
    const ask = served(
      smallTree({
        me: { father: 'dad', born: 1990, died: 2015 },
        dad: { father: 'grandpa', living: true },
        grandpa: { father: 'founder', living: true },
        founder: { born: 1900, died: 1970 },
      })
    )
    const { overall } = ask('longestLines', { ranking: 'total', limit: 1 })
    const [me, dad, grandpa, founder] = threadRows(overall[0], history, 'es')

    for (const row of [dad, grandpa]) {
      expect(row).toMatchObject({ living: true, event: null })
      // No year in any field of the row.
      expect(JSON.stringify(row)).not.toMatch(/\b1\d{3}\b/)
      expect(row.years).toEqual({ key: 'thread.undated', params: {} })
    }
    expect(me.years?.params).toEqual({ birth: '1990', death: '2015' })
    expect(founder.years?.params).toEqual({ birth: '1900', death: '1970' })
  })

  it('test_living_siblings_are_not_ordered_by_a_guessed_year', () => {
    // By the years of their dead children `first` would be the youngest.
    const ask = served(
      smallTree({
        me: { father: 'dad', living: true },
        first: { father: 'dad', living: true },
        second: { father: 'dad', living: true },
        third: { father: 'dad', living: true },
        late: { father: 'first', born: 2010, died: 2011 },
        early: { father: 'third', born: 1980, died: 1981 },
        gone: { father: 'dad', born: 1950, died: 1960 },
      })
    )

    const order = ['gone', 'first', 'second', 'third']
    expect(ask('person', { personId: 'me' }).siblings.map(({ id }) => id)).toEqual(order)
    const { children } = ask('person', { personId: 'dad' })
    expect(children.map(({ id }) => id)).toEqual(['gone', 'me', 'first', 'second', 'third'])
  })

  it('test_living_siblings_come_last_in_source_order_also_when_the_server_dates_them', () => {
    // By their recorded years they would come first, and youngest before eldest.
    const tree = smallTree({
      me: { father: 'dad', born: 1955, died: 2001 },
      late: { father: 'dad', living: true, born: 1949 },
      gone: { father: 'dad', born: 1970, died: 1990 },
      early: { father: 'dad', living: true, born: 1940 },
      first: { father: 'dad', born: 1960, died: 1991 },
      dad: { born: 1915, died: 1980 },
    })
    const engine = new TreeQueryEngine(fictionalSnapshot(redactLiving(tree, 'full')))
    const sheet = (personId: string) => engine.answer({ kind: 'person', viewerId: 'me', personId })

    const { siblings } = sheet('me')
    expect(siblings.map(({ id }) => id)).toEqual(['first', 'gone', 'late', 'early'])
    // The years are there, so only the order was at stake.
    expect(siblings.at(-1)?.birth?.year).toBe(1940)
    expect(sheet('dad').children.map(({ id }) => id)).toEqual([
      ...['me', 'first', 'gone', 'late', 'early'],
    ])
  })

  it('test_no_page_dates_or_places_a_living_person', () => {
    const seen = new Set<string>()
    for (let seed = 1; seed <= 30; seed++) {
      const found = [...everythingSaidAboutTheLiving(seed, 'name_only', seen)]
      expect(found, `seed ${seed}`).toEqual([])
    }

    // It would pass for free if no answer had anybody living in it.
    expect([...seen].sort()).toEqual([
      ...[
        'ancestorFan',
        'familyTree',
        'familyTreeBranches',
        'lifeLine',
        'lineEndsPage',
        'longestLines',
        'nearest',
        'parentsMayBe',
        'person',
      ],
      ...[
        'persons',
        'search',
        'sides',
        'skyPersons',
        'skyStar',
        'summary',
        'surnameCarriers',
        'surnameOrder',
        'surnameThreads',
      ],
      ...['thread', 'viewer', 'whoMayBe'],
    ])
    // Nor would the check see anything if it looked in the wrong fields.
    const told = [...everythingSaidAboutTheLiving(1, 'full', new Set())].join(' ')
    for (const kind of ['aliveInYear', 'ancestorFan', 'bornInCountry', 'lifeLine', 'person']) {
      expect(told).toContain(kind)
    }
    // The surnames and the lists of the sky date and place only the dead, also when the server sends all about the living.
    for (let seed = 1; seed <= 10; seed++) {
      const found = [...everythingSaidAboutTheLiving(seed, 'full', new Set())]
      expect(
        found.filter((what) => /^(surname|skyPersons)/.test(what)),
        `seed ${seed}`
      ).toEqual([])
    }
  })
})

/** What could date or place somebody, in any view-model of a person. */
const TELLING = [
  ...['year', 'birth', 'death', 'life', 'age', 'ageAtDeath', 'century', 'mark', 'event'],
  ...['birthPlace', 'birthCountry', 'place', 'country', 'marriage'],
]

/** `kind: field` for whatever the pages say about when or where somebody living was. */
function* everythingSaidAboutTheLiving(
  seed: number,
  policy: LivingPolicy,
  seen: Set<string>
): Generator<string> {
  const tree = mixedFamily(seed)
  const living = new Set(tree.persons.filter((person) => person.living).map(({ id }) => id))
  const engine = new TreeQueryEngine(fictionalSnapshot(redactLiving(tree, policy)))

  for (const viewerId of [tree.rootPersonId, tree.persons[5].id]) {
    const ask = <K extends TreeQueryKind>(kind: K, input: TreeQueryInput<K>) =>
      engine.answer<K>({ ...input, kind, viewerId } as unknown as TreeQuery<K>)
    const untilYear = 2026
    const personIds = tree.persons.map(({ id }) => id)
    const lines = ask('longestLines', { ranking: 'total', limit: 5 })
    const related = ask('persons', { personIds })
    const fan = ask('ancestorFan', { generations: 7 })
    const feedFacts = ask('feedFacts', {})
    const surnameThreads = ask('surnameThreads', {})
    const surnameRanking = [
      ...[0, 1, 2].map((page) => ask('surnameRanking', { text: null, page })),
      ask('surnameRanking', { text: 'a', page: 0 }),
    ]
    const surnameKeys = [
      ...new Set(surnameRanking.flatMap(({ rows }) => rows.map(({ key }) => key))),
    ]
    const surnameCarriers = surnameKeys.flatMap((key) =>
      [0, 1, 2, 3].map((page) => ask('surnameCarriers', { key, page }))
    )
    // What somebody of the family would type: the name of a relative, or their own with those surnames.
    const someNames = tree.persons.slice(0, 40).map((person) => person.displayName)
    // A record, so that a new kind of question does not compile until it is asked here.
    const answers: Record<TreeQueryKind, unknown[]> = {
      summary: [ask('summary', {})],
      facts: [ask('facts', {})],
      feedFacts: [feedFacts],
      grandparentReach: [ask('grandparentReach', {})],
      viewer: [ask('viewer', {})],
      // Who is alive, by their id: nothing of when or where.
      living: [ask('living', {})],
      longestLines: [lines],
      persons: [related, related.map((person) => personLine(person, 'es', person.kinship))],
      nearest: [ask('nearest', { limit: 50 })],
      search: [ask('search', { text: 'a', limit: 50 })],
      person: personIds.map((personId) => ask('person', { personId })),
      surnames: [
        ask('surnames', { like: null, limit: 50 }),
        ask('surnames', { like: 'a', limit: 50 }),
      ],
      // The first visit names the living, and says nothing of when or where.
      sides: [ask('sides', {})],
      whoMayBe: someNames.map((name) =>
        ask('whoMayBe', { name, side: 'paternal', limit: 50, page: 0 })
      ),
      parentsMayBe: someNames.map((name) =>
        ask('parentsMayBe', {
          ...{ name, side: 'unknown', limit: 50, page: 0 },
          ...{ thisYear: untilYear, except: null },
        })
      ),
      completeness: [ask('completeness', {})],
      pedigreeCollapse: [ask('pedigreeCollapse', {})],
      ancestorFan: [fan],
      lineEnds: [ask('lineEnds', {})],
      lineEndsPage: (['ends', 'halfOpen'] as const).map((list) =>
        ask('lineEndsPage', { list, branch: null, page: 0 })
      ),
      timeline: [ask('timeline', { untilYear })],
      lifeLine: GRANDPARENT_BRANCH_NAMES.map((branch) => ask('lifeLine', { branch, untilYear })),
      aliveInYear: [1850, 1900, 1950, 1975, 2000, 2026].map((year) =>
        ask('aliveInYear', { year, page: 0, untilYear })
      ),
      origins: [ask('origins', {})],
      bornInCountry: ['XA', 'XB', 'XC', 'XD'].map((countryCode) =>
        ask('bornInCountry', { countryCode, century: null, page: 0 })
      ),
      surnameOrder: SURNAME_LEVELS.map((level) => ask('surnameOrder', { level })),
      surnameThreads,
      surnameRanking,
      surnameCarriers,
      surnameGenerations: [ask('surnameGenerations', {})],
      sky: [ask('sky', {})],
      skyStar: personIds.map((_, star) => ask('skyStar', { star })),
      skyPersons: Array.from({ length: 9 }, (_, constellation) =>
        [0, 1].map((page) => ask('skyPersons', { constellation, generation: 0, page }))
      ),
      familyTree: personIds.map((focusId) =>
        ask('familyTree', { focusId, generations: 4, open: [] })
      ),
      familyTreeBranches: personIds.map((focusId) =>
        ask('familyTreeBranches', { focusId, from: ['1', '2', '3'], generations: 4, to: null })
      ),
      cardFacts: [ask('cardFacts', {})],
      cardLine: GRANDPARENT_BRANCH_NAMES.flatMap((branch) =>
        (['total', 'documented'] as const).map((ranking) => ask('cardLine', { branch, ranking }))
      ),
      cardNumbers: [ask('cardNumbers', {})],
      cardOrigins: [ask('cardOrigins', {})],
      cardFan: [ask('cardFan', {})],
      cardSky: [ask('cardSky', {})],
      cardGenerations: [ask('cardGenerations', {})],
      cardTimeline: [1850, 1900, 1950, 1975, 2000, 2026].map((year) =>
        ask('cardTimeline', { year, untilYear })
      ),
      cardSurnames: CARD_SURNAME_LEVELS.map((level) => ask('cardSurnames', { level })),
      cardSurname: surnameKeys.map((key) => ask('cardSurname', { key })),
      cardAncestor: personIds.map((personId) => ask('cardAncestor', { personId })),
      journey: [ask('journey', { branch: null, follow: null })],
      journeyStep: [1, 2, 3].map((generation) =>
        ask('journeyStep', { branch: null, follow: null, generation })
      ),
      journeyPersons: ['XA', 'XB', 'XC', 'XD'].flatMap((countryCode) =>
        [1, 2, 3].map((generation) =>
          ask('journeyPersons', { branch: null, follow: null, generation, countryCode, page: 0 })
        )
      ),
    }
    const shown = {
      ...answers,
      thread: lines.overall.map((line) => threadRows(line, history, 'es')),
    }
    for (const [kind, answer] of Object.entries(shown)) {
      for (const field of toldAboutTheLiving(answer, () => seen.add(kind)))
        yield `${kind}: ${field}`
    }
    yield* datedPlacesOfTheFan(fan)
    yield* yearsAndPlacesOfNobodyDead(tree, {
      ...{ surnameThreads, surnameRanking, surnameCarriers },
    })
    // The facts have no `living`: whoever they name with a date may not be.
    const facts = JSON.stringify([feedFacts, answers.facts], (_, value: unknown) =>
      typeof value === 'bigint' ? String(value) : value
    )
    for (const [, id] of facts.matchAll(/"id":"([^"]+)"/g)) {
      if (living.has(id) && id !== viewerId) yield 'feedFacts: names somebody living'
    }
  }
}

function* toldAboutTheLiving(value: unknown, onLiving: () => void): Generator<string> {
  if (typeof value !== 'object' || value === null) return
  if (Array.isArray(value)) {
    for (const item of value) yield* toldAboutTheLiving(item, onLiving)
    return
  }
  const fields = value as Record<string, unknown>
  if (fields['living'] === true) {
    onLiving()
    for (const field of TELLING) if ((fields[field] ?? null) !== null) yield field
    const phrases = [fields['years'], ...((fields['details'] as unknown[] | undefined) ?? [])]
    for (const phrase of phrases as ({ key: string } | undefined)[]) {
      if (/^thread\.(?:lifespan|born|died|around)$/.test(phrase?.key ?? '')) yield 'years'
    }
  }
  for (const inner of Object.values(fields)) yield* toldAboutTheLiving(inner, onLiving)
}

interface SurnameAnswers {
  surnameThreads: SurnameThreadView[]
  surnameRanking: SurnameRanking[]
  surnameCarriers: (SurnameCarriersPage | null)[]
}

/** A thread and a surname have years and a country without a person: somebody dead has to have them. */
function* yearsAndPlacesOfNobodyDead(tree: TreeData, answers: SurnameAnswers): Generator<string> {
  const countryOf = new Map(tree.places.map(({ id, countryCode }) => [id, countryCode]))
  const birthplaceOf = new Map(
    tree.persons
      .filter(({ living }) => !living)
      .map(({ id, birth }) => [id, countryOf.get(birth?.placeId ?? '')])
  )
  for (const { steps, earliestYear } of answers.surnameThreads) {
    const dated = steps.filter(({ living, year }) => !living && year !== null)
    if (earliestYear !== null && dated.at(-1)?.year?.year !== earliestYear.year)
      yield 'surnameThreads: earliestYear'
  }
  for (const { key, centuries, countryCode } of answers.surnameRanking.flatMap(
    ({ rows }) => rows
  )) {
    const carriers = answers.surnameCarriers.flatMap((page) => (page?.key === key ? page.rows : []))
    if (countryCode !== null && !carriers.some(({ id }) => birthplaceOf.get(id) === countryCode))
      yield 'surnameRanking: country'
    if (centuries === null) continue
    const known = carriers.flatMap(({ living, year }) =>
      living || year === null ? [] : [centuryOf(year.year)]
    )
    if (Math.min(...known) !== centuries.from || Math.max(...known) !== centuries.to)
      yield 'surnameRanking: centuries'
  }
}

/** The fan has its years and countries in lists of their own. */
function* datedPlacesOfTheFan(fan: AncestorFan): Generator<string> {
  for (const [at, row] of fan.person.entries()) {
    if (row === -1 || !fan.persons[row].living) continue
    if (fan.birthYear[at] !== null) yield 'ancestorFan: birthYear'
    if (fan.country[at] !== null) yield 'ancestorFan: country'
  }
}
