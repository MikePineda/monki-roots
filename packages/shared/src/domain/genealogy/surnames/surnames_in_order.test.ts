import assert from 'node:assert/strict'
import { test } from 'node:test'
import { collapsedChain } from '../../../testing/collapsed_chain.ts'
import { smallTree } from '../../../testing/small_tree.ts'
import { buildTreeGraph, UnknownPersonError } from '../tree_graph.ts'
import { surnamesInOrder } from './surnames_in_order.ts'

/** Ids are the steps from the viewer: "fm" is the father's mother. */
const graph = buildTreeGraph(
  smallTree({
    me: { surname: 'Alfizz Bemoor', father: 'f', mother: 'm' },
    f: { surname: 'Alfizz Cequan', father: 'ff', mother: 'fm' },
    m: { surname: 'Bemoor Dorbix', father: 'mf', mother: 'mm' },
    ff: { surname: 'Alfizz Ezorn', father: 'fff', mother: 'ffm' },
    fm: { surname: 'Cequan Fexmuth', father: 'fmf', mother: 'fmm' },
    mf: { surname: 'Bemoor Gwizz', father: 'mff', mother: 'mfm' },
    mm: { surname: 'Dorbix Alfizz', father: 'mmf', mother: 'mmm' },
    fff: { surname: 'Alfizz', father: 'ffff' },
    ffm: { surname: 'Ezorn' },
    fmf: { surname: 'Cequan' },
    fmm: { surname: 'Fexmuth' },
    mff: { surname: 'Bemoor' },
    mfm: { surname: 'Gwizz' },
    mmf: { surname: 'Dorbix' },
    mmm: { surname: 'ALFIZZ' },
    ffff: { surname: 'Alfizz' },
  })
)
const surnamesOf = (generation: number) =>
  surnamesInOrder(graph, 'me', generation).surnames!.map(({ surname }) => surname)

test('test_your_eight_surnames_come_in_the_traditional_order', () => {
  assert.deepEqual(surnamesOf(1), ['Alfizz', 'Bemoor'])
  assert.deepEqual(surnamesOf(2), ['Alfizz', 'Bemoor', 'Cequan', 'Dorbix'])
  assert.deepEqual(surnamesOf(3), [
    ...['Alfizz', 'Bemoor', 'Cequan', 'Dorbix'],
    ...['Ezorn', 'Gwizz', 'Fexmuth', 'ALFIZZ'],
  ])
})

test('test_the_order_is_that_of_the_parents_interleaved_at_every_level', () => {
  const idsOf = (viewer: string, level: number) =>
    surnamesInOrder(graph, viewer, level).surnames!.map(({ ancestor }) => ancestor?.personId)
  for (const level of [2, 3]) {
    const [fathers, mothers] = [idsOf('f', level - 1), idsOf('m', level - 1)]
    assert.deepEqual(
      idsOf('me', level),
      fathers.flatMap((id, at) => [id, mothers[at]])
    )
  }
})

test('test_each_surname_names_who_carries_it_and_through_whom', () => {
  const { surnames } = surnamesInOrder(graph, 'me', 3)
  assert.deepEqual(surnames![1], {
    path: ['mother', 'father', 'father'],
    branch: 'mothersFather',
    ancestor: { personId: 'mff', name: 'mff Bemoor', generation: 3 },
    // A tree of records has no place outside it.
    outside: false,
    ...{ surname: 'Bemoor', key: 'bemoor', recorded: 'Bemoor', basis: 'children' },
    repeats: null,
  })
  assert.equal(surnames![7].repeats, 0)
  assert.equal(surnamesInOrder(graph, 'me', 1).surnames![0].branch, null)
})

test('test_an_unknown_surname_says_whether_the_ancestor_is_missing', () => {
  const { surnames, summary } = surnamesInOrder(
    buildTreeGraph(
      smallTree({
        me: { father: 'f', mother: 'm' },
        f: { mother: 'fm' },
        m: { father: 'mf', surname: 'Fizz' },
        mf: { surname: 'Fizz' },
      })
    ),
    'me',
    2
  )
  assert.deepEqual(
    surnames!.map(({ ancestor, surname }) => [ancestor?.personId, surname]),
    [
      [undefined, null],
      ['mf', 'Fizz'],
      ['fm', null],
      [undefined, null],
    ]
  )
  assert.equal(surnames![3].branch, 'mothersMother')
  assert.deepEqual(summary, {
    ...{ generation: 2, positions: 4n, known: 1n, unknown: 3n },
    ...{ withoutSurname: 1n, distinct: 1 },
  })
})

test('test_a_level_with_nobody_known_is_summarised_not_listed', () => {
  assert.deepEqual(surnamesInOrder(graph, 'me', 5), {
    summary: {
      ...{ generation: 5, positions: 32n, known: 0n, unknown: 32n },
      ...{ withoutSurname: 0n, distinct: 0 },
    },
    surnames: null,
  })
  assert.equal(surnamesInOrder(graph, 'me', 10_000).summary.known, 0n)
})

test('test_a_level_too_high_to_recite_is_counted_and_not_listed', () => {
  const chain = buildTreeGraph(collapsedChain(300, () => ({ surname: 'Fizz' })))
  assert.equal(surnamesInOrder(chain, 'n0', 10).surnames?.length, 1024)
  const { summary, surnames } = surnamesInOrder(chain, 'n0', 100)
  assert.equal(surnames, null)
  assert.equal(summary.known, 2n ** 100n)
  assert.equal(summary.distinct, 1)
})

test('test_a_level_is_a_whole_number_from_one_up', () => {
  for (const level of [0, -1, 1.5, Number.NaN]) {
    assert.throws(() => surnamesInOrder(graph, 'me', level), RangeError)
  }
  assert.throws(() => surnamesInOrder(graph, 'nobody', 1), UnknownPersonError)
})
