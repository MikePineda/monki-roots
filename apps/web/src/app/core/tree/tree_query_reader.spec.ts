import { fictionalSnapshot } from '../../../testing/fictional-family'
import { DEVICE_VIEWER_ID, relativeBetweenId } from '../../domain/tree/device_only_person'
import { LAST_PAGE_ASKED } from '../../domain/visitor/typed_name'
import type { TreeQuery, TreeQueryKind } from './tree_queries'
import { TreeRequestHandler } from './tree_request_handler'
import { TREE_WORKER_PROTOCOL } from './tree_worker_protocol'

const untilYear = 2026
/** A good question of every kind. */
const GOOD: { [K in TreeQueryKind]: Omit<TreeQuery<K>, 'kind' | 'viewerId'> } = {
  summary: {},
  facts: {},
  feedFacts: {},
  grandparentReach: {},
  longestLines: { ranking: 'total', limit: 3 },
  person: { personId: 'dad' },
  search: { text: 'a', limit: 31 },
  nearest: { limit: 5 },
  persons: { personIds: ['dad', 'nobody'] },
  surnames: { like: null, limit: 5 },
  viewer: {},
  living: {},
  sides: {},
  whoMayBe: { name: 'Tavrik Glimworth', side: 'paternal', limit: 8, page: 0 },
  parentsMayBe: {
    ...{ name: 'Tavrik Glimworth', side: 'unknown', limit: 8, page: 2 },
    ...{ thisYear: untilYear, except: 'uncle' },
  },
  completeness: {},
  pedigreeCollapse: {},
  ancestorFan: { generations: 7, centreId: 'dad' },
  lineEnds: {},
  lineEndsPage: { list: 'ends', branch: null, page: 0 },
  timeline: { untilYear },
  aliveInYear: { untilYear, year: 1650, page: 0 },
  lifeLine: { untilYear, branch: 'fathersFather' },
  origins: {},
  bornInCountry: { countryCode: 'ES', century: 17, page: 0 },
  surnameOrder: { level: 3 },
  surnameThreads: {},
  surnameRanking: { text: 'glim', page: 0 },
  surnameCarriers: { key: 'glimworth', page: 0 },
  surnameGenerations: {},
  sky: {},
  skyStar: { star: 6 },
  skyPersons: { constellation: 1, generation: 4, page: 0 },
  familyTree: { focusId: 'dad', generations: 4, open: ['1c'] },
  familyTreeBranches: { focusId: 'dad', from: ['1c'], generations: 2, to: null },
  cardFacts: {},
  cardLine: { branch: 'fathersFather', ranking: 'total' },
  cardNumbers: {},
  cardOrigins: {},
  cardFan: {},
  cardSky: {},
  cardGenerations: {},
  cardTimeline: { untilYear, year: 1650 },
  cardSurnames: { level: 3 },
  cardSurname: { key: 'glimworth' },
  cardAncestor: { personId: 'dad' },
  journey: { branch: null, follow: null },
  journeyStep: { branch: 'fathersFather', follow: null, generation: 2 },
  journeyPersons: {
    ...{ branch: null, follow: { countryCode: 'XA', from: 2 } },
    ...{ generation: 2, countryCode: 'XA', page: 0 },
  },
}

const TOO_LONG = 'x'.repeat(1001)
const BAD_ID = [undefined, null, 7, '', TOO_LONG, ['dad'], { length: 1 }]
const BAD_COUNT = [undefined, null, '5', 0, -1, 1.5, NaN, Infinity, 1001, 2 ** 53]
const BAD_PAGE = [undefined, null, '0', -1, 0.5, NaN, Infinity, 2 ** 53]
const BAD_YEAR = [undefined, null, '1650', 0, 1650.5, NaN, Infinity, 10_000, -10_000]
const BAD_BRANCH = [undefined, 'constructor', 1, ['fathersFather']]
const BAD_CODE = [undefined, null, 'es', 'ESP', 7, ['ES']]
const BAD_TYPED_NAME = {
  name: [undefined, null, 7, TOO_LONG, ['Tavrik']],
  side: [undefined, null, 'constructor', 'fathers', 1, ['paternal']],
  limit: BAD_COUNT,
  // No answer has a millionth page: nobody is made to look for one.
  page: [...BAD_PAGE, LAST_PAGE_ASKED + 1, 2 ** 40],
}
const BAD_FILTER = {
  branch: BAD_BRANCH,
  follow: [
    ...[undefined, 'ES', 3, [], {}, { countryCode: 'ES' }, { from: 3 }],
    ...BAD_CODE.map((countryCode) => ({ countryCode, from: 3 })),
    ...BAD_PAGE.map((from) => ({ countryCode: 'ES', from })),
  ],
}

/** For each field of each question, what may not be in it. */
const BAD: Partial<Record<TreeQueryKind, Record<string, readonly unknown[]>>> = {
  longestLines: { ranking: [undefined, null, 'constructor', 1], limit: BAD_COUNT },
  person: { personId: BAD_ID },
  search: { text: [undefined, null, 7, TOO_LONG, ['a']], limit: BAD_COUNT },
  nearest: { limit: BAD_COUNT },
  persons: {
    personIds: [
      undefined,
      null,
      'dad',
      { length: 0 },
      ['dad', 7],
      [TOO_LONG],
      Array(1001).fill('a'),
    ],
  },
  surnames: { like: [undefined, 7, TOO_LONG, ['a']], limit: BAD_COUNT },
  whoMayBe: BAD_TYPED_NAME,
  parentsMayBe: {
    ...{ ...BAD_TYPED_NAME, thisYear: BAD_YEAR },
    // Nobody, or somebody of the tree: never somebody who exists on a device only.
    except: [undefined, 7, '', TOO_LONG, ['uncle'], DEVICE_VIEWER_ID, relativeBetweenId(1)],
  },
  ancestorFan: {
    generations: [undefined, null, '7', -1, 0.5, NaN, Infinity, 13],
    centreId: BAD_ID.slice(1),
  },
  lineEndsPage: { list: [undefined, null, 'toString'], branch: BAD_BRANCH, page: BAD_PAGE },
  timeline: { untilYear: BAD_YEAR },
  aliveInYear: { untilYear: BAD_YEAR, year: BAD_YEAR, page: BAD_PAGE },
  lifeLine: { untilYear: BAD_YEAR, branch: [null, ...BAD_BRANCH] },
  bornInCountry: {
    countryCode: [undefined, null, 'es', 'ESP', 7, ['ES']],
    century: [undefined, '17', 0, 1.5, 101, -101],
    page: BAD_PAGE,
  },
  surnameOrder: { level: [undefined, null, '3', 0, 7, 1.5, NaN, Infinity] },
  surnameRanking: { text: [undefined, 7, TOO_LONG, ['a']], page: BAD_PAGE },
  surnameCarriers: { key: BAD_ID, page: BAD_PAGE },
  skyStar: { star: BAD_PAGE },
  skyPersons: {
    constellation: [undefined, null, '1', -1, 0.5, NaN, 9],
    generation: BAD_PAGE,
    page: BAD_PAGE,
  },
  familyTree: {
    focusId: BAD_ID,
    generations: [undefined, null, '4', 0, 2, 13, 4.5, NaN],
    open: [undefined, null, '1c', ['0'], ['x'], [7], [TOO_LONG], Array(13).fill('1c')],
  },
  familyTreeBranches: {
    focusId: BAD_ID,
    from: [undefined, null, '1c', ['0'], [7], [TOO_LONG], Array(25).fill('1c')],
    generations: [undefined, null, '2', 0, 11, 1.5, NaN],
    to: [undefined, '', '0', 'x', 7, ['1c'], TOO_LONG],
  },
  cardLine: {
    branch: [null, ...BAD_BRANCH],
    ranking: [undefined, null, 'constructor', 1],
  },
  cardTimeline: { untilYear: BAD_YEAR, year: BAD_YEAR },
  // The page lists up to 64 surnames, and a card 16.
  cardSurnames: { level: [undefined, null, '3', 0, 5, 6, 1.5, NaN, Infinity] },
  cardSurname: { key: BAD_ID },
  cardAncestor: { personId: BAD_ID },
  journey: BAD_FILTER,
  journeyStep: { ...BAD_FILTER, generation: BAD_PAGE },
  journeyPersons: {
    ...BAD_FILTER,
    ...{ generation: BAD_PAGE, countryCode: BAD_CODE, page: BAD_PAGE },
  },
}

describe('questions at the boundary of the worker', () => {
  const kinds = Object.keys(GOOD) as TreeQueryKind[]
  const handler = new TreeRequestHandler()
  const send = (message: object) =>
    handler.handle(structuredClone({ protocol: TREE_WORKER_PROTOCOL, id: 1, ...message }))
  const ask = (query: object) => send({ type: 'query', query: { viewerId: 'root', ...query } })

  beforeAll(() => void send({ type: 'load', snapshot: fictionalSnapshot() }))

  it.each(kinds)('test_a_good_question_is_answered: %s', (kind) => {
    expect(ask({ kind, ...GOOD[kind] })).toMatchObject({ ok: true })
    expect(ask({ kind, ...GOOD[kind], legendCutoffYear: 1500 })).toMatchObject({ ok: true })
  })

  it.each(kinds)('test_a_bad_field_is_an_invalid_request: %s', (kind) => {
    const fields = {
      viewerId: BAD_ID,
      legendCutoffYear: BAD_YEAR.slice(1),
      ...BAD[kind],
    }
    // Every field of the question has its bad values here.
    expect(Object.keys(fields)).toEqual(expect.arrayContaining(Object.keys(GOOD[kind])))

    for (const [field, values] of Object.entries(fields)) {
      for (const value of values) {
        expect(ask({ kind, ...GOOD[kind], [field]: value }), `${field}: ${String(value)}`).toEqual({
          ...{ protocol: TREE_WORKER_PROTOCOL, id: 1, ok: false },
          code: 'E_INVALID_REQUEST',
        })
      }
    }
  })

  describe('from a viewer the tree does not have', () => {
    const invalid = { protocol: TREE_WORKER_PROTOCOL, id: 1, ok: false, code: 'E_INVALID_REQUEST' }
    const grandchild = { personId: 'dad', line: ['mother', 'father'], partnerId: null }
    const placed = { viewerId: DEVICE_VIEWER_ID, viewerDescends: grandchild }

    it.each(kinds)('test_a_good_question_of_a_device_only_viewer_is_answered: %s', (kind) => {
      expect(ask({ kind, ...GOOD[kind], ...placed })).toMatchObject({ ok: true })
    })

    it('test_a_typed_name_is_answered_up_to_its_last_page_which_is_empty', () => {
      for (const kind of ['whoMayBe', 'parentsMayBe'] as const) {
        const answer = ask({ kind, ...GOOD[kind], page: LAST_PAGE_ASKED })

        expect(answer, kind).toMatchObject({ ok: true, answer: { page: LAST_PAGE_ASKED } })
      }
      expect(LAST_PAGE_ASKED).toBe(999_999)
    })

    it('test_a_viewer_below_two_persons_of_the_tree_is_answered', () => {
      const viewerDescends = { ...grandchild, partnerId: 'mum' }

      expect(ask({ kind: 'summary', ...placed, viewerDescends })).toMatchObject({ ok: true })
    })

    it.each([
      ...[null, 7, 'dad', [], {}, { personId: 'dad' }, { line: ['father'], partnerId: null }],
      // What said how far below and not through whom: nobody guesses the rest.
      { personId: 'dad', steps: 2 },
      { personId: 'dad', steps: 2, partnerId: null },
      // The way up: one to three steps, each a mother or a father.
      ...[[], 'mf', null, 2, ['father', 'parent'], ['mother', 'mother', 'mother', 'mother']].map(
        (line) => ({ ...grandchild, line })
      ),
      ...BAD_ID.map((personId) => ({ ...grandchild, personId })),
      ...BAD_ID.filter((id) => id !== null).map((partnerId) => ({ ...grandchild, partnerId })),
      { personId: 'dad', line: ['father'] },
      // Nobody descends from somebody who exists on the device only, or beside one.
      { ...grandchild, personId: DEVICE_VIEWER_ID },
      { ...grandchild, personId: relativeBetweenId(1) },
      { ...grandchild, partnerId: DEVICE_VIEWER_ID },
      { ...grandchild, partnerId: relativeBetweenId(2) },
    ])('test_an_ancestor_that_makes_no_sense_is_an_invalid_request: %j', (viewerDescends) => {
      expect(ask({ kind: 'summary', ...placed, viewerDescends })).toEqual(invalid)
    })

    it('test_a_device_only_viewer_without_an_ancestor_is_an_invalid_request', () => {
      expect(ask({ kind: 'summary', viewerId: DEVICE_VIEWER_ID })).toEqual(invalid)
    })

    it('test_a_person_of_the_tree_is_never_placed_below_another', () => {
      expect(ask({ kind: 'summary', ...placed, viewerId: 'root' })).toEqual(invalid)
      expect(ask({ kind: 'summary', ...placed, viewerId: relativeBetweenId(1) })).toEqual(invalid)
    })
  })
})
