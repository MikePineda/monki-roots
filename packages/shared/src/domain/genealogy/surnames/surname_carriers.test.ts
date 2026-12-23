import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smallTree } from '../../../testing/small_tree.ts'
import { syntheticTree } from '../../../testing/synthetic_tree.ts'
import { buildTreeGraph, UnknownPersonError } from '../tree_graph.ts'
import { ancestorSurnames } from './ancestor_surnames.ts'
import { surnameCarriers } from './surname_carriers.ts'

const graph = buildTreeGraph(
  smallTree({
    me: { surname: 'Glim Tarn', father: 'f', mother: 'm' },
    f: { surname: 'Glim Fizz', father: 'ff', mother: 'fm' },
    ff: { surname: 'GLIM' },
    fm: { surname: 'Fizz', father: 'fmf' },
    fmf: { surname: 'Glím' },
    m: { surname: 'Tarn', father: 'mf' },
    mf: { surname: 'Tarn', mother: 'mfm' },
    mfm: { surname: 'Glim' },
    aunt: { surname: 'Glim', father: 'ff' },
  })
)

test('test_the_carriers_of_a_surname_are_listed_nearest_first', () => {
  const { carriers, ...glim } = surnameCarriers(graph, 'me', 'glim')!

  // Neither the viewer nor an aunt is an ancestor.
  assert.deepEqual(glim, {
    ...{ surname: 'Glim', key: 'glim', total: 4 },
    spellings: ['Glim', 'GLIM', 'Glím'],
  })
  assert.deepEqual(
    carriers.map(({ personId, surname, generation, branches }) => [
      ...[personId, surname, generation],
      branches,
    ]),
    [
      ['f', 'Glim', 1, []],
      ['ff', 'GLIM', 2, ['fathersFather']],
      ['fmf', 'Glím', 3, ['fathersMother']],
      ['mfm', 'Glim', 3, ['mothersFather']],
    ]
  )
})

test('test_the_carriers_come_in_pages', () => {
  const page = (offset: number, limit = 3) =>
    surnameCarriers(graph, 'me', 'glim', { offset, limit })!

  assert.deepEqual(
    [...page(0).carriers, ...page(3).carriers].map(({ personId }) => personId),
    ['f', 'ff', 'fmf', 'mfm']
  )
  assert.equal(page(3).total, 4)
  assert.deepEqual(page(4).carriers, [])
  assert.equal(page(-1).carriers.length, 3)
  assert.deepEqual(page(0, -1).carriers, [])
})

test('test_a_surname_nobody_carries_is_null', () => {
  for (const key of ['skrindle', '', 'Glim', 'constructor', '__proto__']) {
    assert.equal(surnameCarriers(graph, 'me', key), null)
  }
  assert.throws(() => surnameCarriers(graph, 'nobody', 'glim'), UnknownPersonError)
})

test('test_every_surname_of_the_ranking_has_as_many_carriers_as_it_says', () => {
  const large = buildTreeGraph(syntheticTree({ seed: 7, personCount: 900, twoSurnames: true }))
  const viewerId = large.tree.rootPersonId
  const { surnames } = ancestorSurnames(large, viewerId, { limit: 1000 })

  assert.ok(surnames.length > 5)
  for (const { key, ancestors, spellings, nearestGeneration } of surnames) {
    const answer = surnameCarriers(large, viewerId, key, { limit: 1000 })!
    assert.equal(answer.carriers.length, ancestors)
    assert.equal(new Set(answer.carriers.map(({ personId }) => personId)).size, ancestors)
    assert.equal(answer.spellings.length, spellings)
    assert.equal(answer.carriers[0].generation, nearestGeneration)
  }
})
