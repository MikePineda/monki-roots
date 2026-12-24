import { fictionalSnapshot } from '../../../testing/fictional-family'
import { travellingFamily } from '../../../testing/travelling-family'
import { MainThreadTreeEngine } from './main_thread_tree_engine'
import type { TreeQuery } from './tree_queries'
import { TreeQueryEngine } from './tree_query_engine'
import { TreeRequestHandler } from './tree_request_handler'
import { TREE_WORKER_PROTOCOL } from './tree_worker_protocol'

const UNKNOWN_KINDS = ['constructor', '__proto__', 'toString', 'answer', 'Summary', '', 7, null]

const loaded = () => {
  const handler = new TreeRequestHandler()
  const load = {
    protocol: TREE_WORKER_PROTOCOL,
    id: 1,
    type: 'load',
    snapshot: fictionalSnapshot(),
  }
  expect(handler.handle(load)).toMatchObject({ id: 1, ok: true })
  return handler
}

describe('dispatch of tree questions', () => {
  afterEach(() => vi.restoreAllMocks())

  it.each(UNKNOWN_KINDS)(
    'test_an_unknown_query_kind_is_a_typed_error_not_a_call: %s',
    async (kind) => {
      const query = { kind, viewerId: 'root' } as unknown as TreeQuery
      const engine = new TreeQueryEngine(fictionalSnapshot())
      expect(() => engine.answer(query)).toThrow(
        expect.objectContaining({ code: 'E_UNKNOWN_QUERY' })
      )

      const local = await MainThreadTreeEngine.load(fictionalSnapshot())
      await expect(local.ask(query)).rejects.toMatchObject({ code: 'E_UNKNOWN_QUERY' })

      const handler = loaded()
      const answered = vi.spyOn(TreeQueryEngine.prototype, 'answer')
      expect(
        handler.handle({ protocol: TREE_WORKER_PROTOCOL, id: 2, type: 'query', query })
      ).toEqual({ protocol: TREE_WORKER_PROTOCOL, id: 2, ok: false, code: 'E_UNKNOWN_QUERY' })
      expect(answered).not.toHaveBeenCalled()
    }
  )

  it.each([
    [{ kind: 'origins' }, { undated: 1, whole: { unknown: 2 } }],
    [{ kind: 'bornInCountry', countryCode: 'ES', century: null, page: 0 }, { total: 3 }],
    [
      { kind: 'bornInCountry', countryCode: 'ES', century: 19, page: 1 },
      { total: 2, rows: [] },
    ],
  ])('test_the_questions_of_the_map_are_answered_across_the_boundary: %o', (asked, answer) => {
    const handler = new TreeRequestHandler()
    const send = (id: number, message: object) =>
      handler.handle(structuredClone({ protocol: TREE_WORKER_PROTOCOL, id, ...message }))
    send(1, { type: 'load', snapshot: fictionalSnapshot(travellingFamily()) })
    const response = send(2, { type: 'query', query: { viewerId: 'root', ...asked } })

    expect(structuredClone(response)).toMatchObject({ id: 2, ok: true, answer })
  })

  it.each([
    [
      { kind: 'surnameOrder', level: 2 },
      { level: 2, positions: 4, known: 3, distinct: 3 },
    ],
    [{ kind: 'surnameThreads' }, [{ surname: 'Glimworth' }, {}, {}, {}, {}]],
    [
      { kind: 'surnameRanking', text: null, page: 0 },
      { total: 5, most: 2, totals: { ancestors: 8, withoutSurname: 0, distinct: 5 } },
    ],
    [
      { kind: 'surnameRanking', text: 'VÉX', page: 0 },
      { total: 1, text: 'VÉX' },
    ],
    [
      { kind: 'surnameCarriers', key: 'vexlantis', page: 0 },
      { total: 2, rows: [{ id: 'founder' }, { id: 'undated' }] },
    ],
    [
      { kind: 'surnameCarriers', key: 'vexlantis', page: 1 },
      { total: 2, rows: [] },
    ],
    [{ kind: 'surnameCarriers', key: 'nobody', page: 0 }, null],
    [
      { kind: 'surnameGenerations' },
      [{ generation: 1, ancestors: 2, unshared: 2 }, {}, {}, {}, {}],
    ],
  ])('test_the_questions_about_surnames_are_answered_across_the_boundary: %o', (asked, answer) => {
    const handler = loaded()
    const message = { type: 'query', query: { viewerId: 'root', ...asked } }
    const response = handler.handle(
      structuredClone({ protocol: TREE_WORKER_PROTOCOL, id: 2, ...message })
    )

    expect(structuredClone(response)).toMatchObject({ id: 2, ok: true, answer })
  })

  it('test_the_questions_of_the_journey_are_answered_across_the_boundary', () => {
    const filter = { branch: null, follow: null }
    const send = (asked: object) =>
      structuredClone(
        loaded().handle(
          structuredClone({
            ...{ protocol: TREE_WORKER_PROTOCOL, id: 2, type: 'query' },
            query: { viewerId: 'root', ...filter, ...asked },
          })
        )
      )
    expect(send({ kind: 'journey' })).toMatchObject({
      ok: true,
      answer: { filter, countryCodes: ['XA'], rows: [{ known: 2, located: 1 }, {}, {}, {}, {}] },
    })
    expect(send({ kind: 'journeyStep', generation: 1 })).toMatchObject({
      answer: { dots: [{ lat: 10, lng: 20, count: 1 }], routes: [] },
    })
    expect(
      send({ kind: 'journeyPersons', generation: 1, countryCode: 'XA', page: 0 })
    ).toMatchObject({
      answer: { total: 1, rows: [{ id: 'dad', place: { name: 'Port Glimmer' } }] },
    })
  })

  it.each([
    [{ kind: 'sky' }, { ancestors: 8, deepest: 5, constellations: [{ surname: 'Vexlantis' }] }],
    [
      { kind: 'skyStar', star: 6 },
      { person: { id: 'founder' }, generation: 3 },
    ],
    [{ kind: 'skyStar', star: 99 }, null],
    [
      { kind: 'skyPersons', constellation: 1, generation: 4, page: 0 },
      { total: 2, rows: [{ id: 'undated' }, { id: 'myth', legendary: true }] },
    ],
    [{ kind: 'cardSky' }, { ancestors: 8, generations: 5 }],
  ])(
    'test_the_questions_of_the_star_chart_are_answered_across_the_boundary: %o',
    (asked, answer) => {
      const message = { type: 'query', query: { viewerId: 'root', ...asked } }
      const response = loaded().handle(
        structuredClone({ protocol: TREE_WORKER_PROTOCOL, id: 2, ...message })
      )

      expect(structuredClone(response)).toMatchObject({ id: 2, ok: true, answer })
    }
  )

  it('test_the_question_of_the_family_tree_is_answered_across_the_boundary', () => {
    const asked = { kind: 'familyTree', viewerId: 'root', focusId: 'dad', generations: 3, open: [] }
    const response = loaded().handle(
      structuredClone({ protocol: TREE_WORKER_PROTOCOL, id: 2, type: 'query', query: asked })
    )

    expect(structuredClone(response)).toMatchObject({
      ...{ id: 2, ok: true },
      answer: {
        slots: expect.arrayContaining([
          expect.objectContaining({ number: '1', side: null }),
          expect.objectContaining({ number: '2', side: 'father' }),
          expect.objectContaining({ number: '3', side: 'mother' }),
        ]),
      },
    })
  })

  it('test_what_grows_on_the_family_tree_is_answered_across_the_boundary', () => {
    const asked = {
      ...{ kind: 'familyTreeBranches', viewerId: 'root', focusId: 'root' },
      ...{ from: ['4', '6'], generations: 1, to: null },
    }
    const response = loaded().handle(
      structuredClone({ protocol: TREE_WORKER_PROTOCOL, id: 2, type: 'query', query: asked })
    )

    expect(structuredClone(response)).toMatchObject({
      ...{ id: 2, ok: true },
      answer: {
        families: [
          { child: '4', parents: [{ kind: 'person', number: '8', home: null }, { number: '9' }] },
          { child: '6', parents: [{ kind: 'reference', number: 'c', home: '8' }, {}] },
        ],
        persons: [{ id: 'founder' }],
      },
    })
  })

  const query = { kind: 'summary', viewerId: 'root' }
  const envelope = { protocol: TREE_WORKER_PROTOCOL, id: 3 }
  class Request {
    readonly protocol = TREE_WORKER_PROTOCOL
    readonly id = 3
    readonly type = 'query'
    readonly query = query
  }

  it.each<[string, unknown, number, string]>([
    ['nothing', undefined, 0, 'E_INVALID_REQUEST'],
    ['a text', 'load', 0, 'E_INVALID_REQUEST'],
    ['a list', [envelope], 0, 'E_INVALID_REQUEST'],
    ['a class instance', new Request(), 0, 'E_INVALID_REQUEST'],
    ['no id', { protocol: TREE_WORKER_PROTOCOL, type: 'query', query }, 0, 'E_INVALID_REQUEST'],
    ['an unknown type', { ...envelope, type: 'constructor' }, 3, 'E_INVALID_REQUEST'],
    ['no query', { ...envelope, type: 'query' }, 3, 'E_INVALID_REQUEST'],
    [
      'no viewer',
      { ...envelope, type: 'query', query: { kind: 'summary' } },
      3,
      'E_INVALID_REQUEST',
    ],
    [
      'a cutoff that is no year',
      { ...envelope, type: 'query', query: { ...query, legendCutoffYear: '1500' } },
      3,
      'E_INVALID_REQUEST',
    ],
    [
      'a centre that is no id',
      { ...envelope, type: 'query', query: { ...query, kind: 'ancestorFan', centreId: 7 } },
      3,
      'E_INVALID_REQUEST',
    ],
    ...(
      [
        ['a list that is not one', { list: 'constructor' }],
        ['a branch that is not one', { branch: '__proto__' }],
        ['a page before the first', { page: -1 }],
        ['half a page', { page: 0.5 }],
        ['no page', { page: undefined }],
        ['a card of the line of nobody', { kind: 'cardLine', ranking: 'total' }],
        [
          'a card of a ranking that is none',
          { kind: 'cardLine', branch: 'fathersFather', ranking: 'constructor' },
        ],
      ] as const
    ).map(([name, wrong]): [string, unknown, number, string] => [
      name,
      {
        ...envelope,
        type: 'query',
        query: { ...query, kind: 'lineEndsPage', list: 'ends', branch: null, page: 0, ...wrong },
      },
      3,
      'E_INVALID_REQUEST',
    ]),
    ...(
      [
        ['a timeline without a present year', { kind: 'timeline', untilYear: undefined }],
        ['a present year that is no number', { kind: 'timeline', untilYear: '2026' }],
        ['the year 0', { kind: 'aliveInYear', year: 0 }],
        ['half a year', { kind: 'aliveInYear', year: 1650.5 }],
        ['a page of nobody', { kind: 'aliveInYear', page: -1 }],
        ['a line through nobody', { kind: 'lifeLine', branch: null }],
        ['a line through a field', { kind: 'lifeLine', branch: 'constructor' }],
        ['births in no country', { kind: 'bornInCountry', countryCode: undefined }],
        ['births in a name', { kind: 'bornInCountry', countryCode: 'México' }],
        ['births in the century 0', { kind: 'bornInCountry', century: 0 }],
        ['births in no century', { kind: 'bornInCountry', century: undefined }],
        ['births on a page of nobody', { kind: 'bornInCountry', page: -1 }],
      ] as const
    ).map(([name, wrong]): [string, unknown, number, string] => [
      name,
      {
        ...envelope,
        type: 'query',
        query: {
          ...{ ...query, untilYear: 2026, year: 1650, page: 0, branch: 'fathersFather' },
          ...{ countryCode: 'MX', century: 17 },
          ...wrong,
        },
      },
      3,
      'E_INVALID_REQUEST',
    ]),
    ['no snapshot', { ...envelope, type: 'load' }, 3, 'E_INVALID_REQUEST'],
    [
      'another protocol',
      { ...envelope, protocol: 99, type: 'query', query },
      3,
      'E_UNSUPPORTED_PROTOCOL_VERSION',
    ],
  ])('test_a_malformed_message_is_refused_at_the_boundary: %s', (_, message, id, code) => {
    expect(loaded().handle(message)).toEqual({
      protocol: TREE_WORKER_PROTOCOL,
      id,
      ok: false,
      code,
    })
  })
})
