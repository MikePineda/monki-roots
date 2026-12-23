import assert from 'node:assert/strict'
import { test } from 'node:test'
import { syntheticTree } from '../../../testing/synthetic_tree.ts'
import { buildTreeGraph } from '../tree_graph.ts'
import { ancestorSurnames } from './ancestor_surnames.ts'
import { findSurname } from './find_surname.ts'
import { matchingSurnames } from './matching_surnames.ts'

const graph = buildTreeGraph(
  syntheticTree({ seed: 3, personCount: 900, depth: 20, twoSurnames: true })
)
const viewerId = graph.tree.rootPersonId

test('test_the_surnames_with_a_text_are_described_like_the_ranking', () => {
  const ranked = new Map(
    ancestorSurnames(graph, viewerId, { limit: 1000 }).surnames.map((one) => [one.key, one])
  )
  for (const text of ['GLÍM', 'de ', 'z', 'mor']) {
    const { total, surnames } = matchingSurnames(graph, viewerId, text, { limit: 1000 })
    const found = findSurname(graph, viewerId, text, 1000)

    assert.ok(total > 0, text)
    assert.equal(total, found.total)
    assert.deepEqual(
      surnames.map(({ key }) => key),
      found.surnames.map(({ key }) => key)
    )
    for (const one of surnames) assert.deepEqual(one, ranked.get(one.key))
  }
})

test('test_the_surnames_with_a_text_come_in_pages', () => {
  const keys = (options: object) =>
    matchingSurnames(graph, viewerId, 'e', options).surnames.map(({ key }) => key)

  assert.deepEqual([...keys({ limit: 4 }), ...keys({ offset: 4, limit: 4 })], keys({ limit: 8 }))
  assert.equal(new Set(keys({ limit: 8 })).size, 8)
})

test('test_a_text_without_anything_to_look_for_matches_nothing', () => {
  for (const text of ['', '  ', '.*', 'glim(']) {
    assert.deepEqual(matchingSurnames(graph, viewerId, text), { total: 0, surnames: [] })
  }
})
