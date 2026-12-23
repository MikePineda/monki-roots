import { buildTreeGraph, kinshipFrom } from '@monkiroots/shared'
import { smallTree, syntheticTree } from '@monkiroots/shared/testing'
import { ViewerKinship } from './viewer_kinship'

describe('ViewerKinship', () => {
  it('test_the_fast_answer_is_the_one_of_the_core_for_everybody', () => {
    const kinds = new Set<string>()
    for (let seed = 1; seed <= 40; seed++) {
      const graph = buildTreeGraph(
        syntheticTree({ seed, personCount: 60, depth: 6, collapseRate: 0.3, siblingRate: 0.4 })
      )
      for (const viewer of graph.persons.filter((_, row) => row % 7 === 0)) {
        const expected = kinshipFrom(graph, viewer.id)
        const kinship = new ViewerKinship(graph, viewer.id)
        for (const [row, { id }] of graph.persons.entries()) {
          expect(kinship.of(row), `seed ${seed}, ${viewer.id} to ${id}`).toEqual(expected(id))
          kinds.add(kinship.of(row).kind)
        }
      }
    }
    expect([...kinds].sort()).toEqual([
      ...['ancestor', 'ancestorSibling', 'cousinOrOther', 'descendant', 'self', 'sibling'],
      ...['spouse', 'spouseOfAncestor', 'unrelated'],
    ])
  })

  it('test_a_relative_of_somebody_apart_is_still_found', () => {
    const graph = buildTreeGraph(
      smallTree({
        root: { father: 'dad' },
        dad: { father: 'grandpa' },
        apart: { father: 'stranger' },
        cousin: { father: 'uncle', mother: 'stranger' },
        uncle: { father: 'grandpa' },
      })
    )
    const kinship = new ViewerKinship(graph, 'root')
    const of = (id: string) => kinship.of(graph.indexById.get(id)!)

    expect(of('apart')).toEqual({ kind: 'unrelated' })
    expect(of('cousin')).toEqual({ kind: 'cousinOrOther', up: 2, down: 2 })
  })
})
