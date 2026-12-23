import { buildTreeGraph } from '@monkiroots/shared'
import { smallTree } from '@monkiroots/shared/testing'
import { familyDistances } from './family_distance'

describe('familyDistances', () => {
  it('test_family_distance_goes_through_parents_children_and_partners', () => {
    const graph = buildTreeGraph(
      smallTree(
        { me: { father: 'dad' }, sister: { father: 'dad' }, wife: {}, stranger: {} },
        { couples: [{ person1Id: 'sister', person2Id: 'wife', marriage: null }] }
      )
    )
    const distances = familyDistances(graph, 0)

    expect(Object.fromEntries(graph.persons.map(({ id }, row) => [id, distances[row]]))).toEqual({
      me: 0,
      dad: 1,
      sister: 2,
      wife: 3,
      stranger: -1,
    })
  })
})
