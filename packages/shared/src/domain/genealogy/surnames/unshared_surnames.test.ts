import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smallTree } from '../../../testing/small_tree.ts'
import { syntheticTree } from '../../../testing/synthetic_tree.ts'
import { buildTreeGraph } from '../tree_graph.ts'
import { surnameCarriers } from './surname_carriers.ts'
import { surnamesByGeneration } from './surnames_by_generation.ts'
import { ancestorSurnames } from './ancestor_surnames.ts'
import { unsharedSurnames } from './unshared_surnames.ts'

test('test_a_surname_is_shared_only_within_its_generation', () => {
  const graph = buildTreeGraph(
    smallTree({
      me: { surname: 'Glim', father: 'f', mother: 'm' },
      f: { surname: 'Glim', father: 'ff', mother: 'fm' },
      m: { surname: 'Tarn', father: 'mf', mother: 'mm' },
      ff: { surname: 'Glim' },
      fm: { surname: 'Fizz' },
      mf: { surname: 'GLIM' },
      mm: { surname: '' },
    })
  )

  assert.deepEqual(unsharedSurnames(graph, 'me'), [2, 1])
  assert.deepEqual(unsharedSurnames(graph, 'ff'), [])
})

test('test_the_unshared_surnames_agree_with_the_lists_of_carriers', () => {
  const graph = buildTreeGraph(syntheticTree({ seed: 5, personCount: 700, twoSurnames: true }))
  const viewerId = graph.tree.rootPersonId
  const expected = surnamesByGeneration(graph, viewerId).map(() => 0)
  for (const { key } of ancestorSurnames(graph, viewerId, { limit: 1000 }).surnames) {
    const generations = surnameCarriers(graph, viewerId, key, { limit: 1000 })!.carriers.map(
      ({ generation }) => generation
    )
    for (const one of generations) {
      if (generations.filter((other) => other === one).length === 1) expected[one - 1]++
    }
  }

  assert.deepEqual(unsharedSurnames(graph, viewerId), expected)
})
