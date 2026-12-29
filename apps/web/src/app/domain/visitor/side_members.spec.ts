import { buildTreeGraph } from '@monkiroots/shared'
import { smallTree } from '@monkiroots/shared/testing'
import { isOnSide, MATERNAL_SIDE, PATERNAL_SIDE, sideMembers } from './side_members'

const tree = smallTree(
  {
    root: { father: 'dad', mother: 'mum' },
    sister: { father: 'dad', mother: 'mum' },
    halfBrother: { father: 'dad', mother: 'other' },
    dad: { father: 'grandpa', mother: 'grandma' },
    uncle: { father: 'grandpa', mother: 'grandma' },
    cousin: { father: 'uncle', mother: 'aunt' },
    mum: { father: 'mumsDad' },
    mumsDad: { father: 'old' },
    stepGran: {},
    stranger: {},
  },
  { couples: [{ person1Id: 'mumsDad', person2Id: 'stepGran', marriage: null }] }
)
const graph = buildTreeGraph(tree)
const sides = sideMembers(graph, graph.indexById.get('root')!)
const of = (id: string) => sides[graph.indexById.get(id)!]

describe('who is on each side of the family of the root', () => {
  it('test_an_ancestor_is_on_the_side_of_the_parent_they_are_reached_through', () => {
    expect(['dad', 'grandpa', 'grandma'].map(of)).toEqual([1, 1, 1])
    expect(['mum', 'mumsDad', 'old'].map(of)).toEqual([2, 2, 2])
  })

  it('test_an_ancestor_beside_one_of_the_other_side_stays_on_their_own', () => {
    // The father of the root had a child with its mother, and is not of her family.
    expect(of('dad')).toBe(PATERNAL_SIDE)
    expect(of('mum')).toBe(MATERNAL_SIDE)
  })

  it('test_a_child_of_an_ancestor_is_on_the_side_of_that_ancestor', () => {
    expect(of('uncle')).toBe(PATERNAL_SIDE)
    expect(of('halfBrother')).toBe(PATERNAL_SIDE)
  })

  it('test_the_root_and_a_full_sibling_are_on_both_sides', () => {
    expect(of('root')).toBe(PATERNAL_SIDE | MATERNAL_SIDE)
    expect(of('sister')).toBe(PATERNAL_SIDE | MATERNAL_SIDE)
  })

  it('test_a_partner_of_an_ancestor_is_on_their_side_as_a_couple_or_through_a_child', () => {
    expect(of('stepGran')).toBe(MATERNAL_SIDE)
    expect(of('other')).toBe(PATERNAL_SIDE)
  })

  it('test_nobody_further_is_on_a_side', () => {
    // A child of a child of an ancestor, the partner of one, and somebody apart.
    expect(['cousin', 'aunt', 'stranger'].map(of)).toEqual([0, 0, 0])
  })

  it('test_both_and_unknown_choose_no_side', () => {
    const dad = graph.indexById.get('dad')!

    expect(isOnSide(sides, dad, 'paternal')).toBe(true)
    expect(isOnSide(sides, dad, 'maternal')).toBe(false)
    expect(isOnSide(sides, dad, 'both')).toBe(false)
    expect(isOnSide(sides, dad, 'unknown')).toBe(false)
  })

  it('test_a_root_without_parents_has_nobody_on_a_side', () => {
    const lonely = buildTreeGraph(smallTree({ root: {}, other: {} }))

    expect([...sideMembers(lonely, 0)]).toEqual([0, 0])
  })
})
