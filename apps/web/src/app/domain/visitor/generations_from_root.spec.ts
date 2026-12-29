import { buildTreeGraph } from '@monkiroots/shared'
import { smallTree } from '@monkiroots/shared/testing'
import { generationsFromRoot, NO_GENERATION } from './generations_from_root'

const tree = smallTree(
  {
    root: { father: 'dad', mother: 'mum' },
    dad: { father: 'grandpa' },
    uncle: { father: 'grandpa' },
    cousin: { father: 'uncle' },
    grandpa: { father: 'old' },
    partner: {},
    kid: { father: 'root' },
    stranger: {},
  },
  { couples: [{ person1Id: 'grandpa', person2Id: 'partner', marriage: null }] }
)
const graph = buildTreeGraph(tree)
const generations = generationsFromRoot(graph, graph.indexById.get('root')!)
const of = (id: string) => generations[graph.indexById.get(id)!]

describe('the generation of everybody counted from the root', () => {
  it('test_each_step_up_is_one_more_and_each_step_down_one_less', () => {
    expect(['root', 'dad', 'mum', 'grandpa', 'old'].map(of)).toEqual([0, 1, 1, 2, 3])
    expect(of('kid')).toBe(-1)
  })

  it('test_a_sibling_of_an_ancestor_and_a_partner_have_the_generation_of_that_ancestor', () => {
    expect(of('uncle')).toBe(1)
    expect(of('partner')).toBe(2)
    expect(of('cousin')).toBe(0)
  })

  it('test_somebody_nothing_ties_to_the_root_has_no_generation', () => {
    expect(of('stranger')).toBe(NO_GENERATION)
  })
})
