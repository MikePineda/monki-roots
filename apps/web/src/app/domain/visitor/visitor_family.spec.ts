import { annotateTree, redactLiving, UnknownPersonError } from '@monkiroots/shared'
import { visitingFamily } from '../../../testing/visiting-family'
import { DEVICE_VIEWER_ID } from '../tree/device_only_person'
import { MATERNAL_SIDE, PATERNAL_SIDE } from './side_members'
import { VisitorFamily } from './visitor_family'

const familyOf = (tree = visitingFamily()) =>
  new VisitorFamily(annotateTree(tree), tree.rootPersonId)

describe('what a first visit needs of a tree', () => {
  it('test_the_living_whom_the_tree_names_are_read_once_with_their_names', () => {
    const family = familyOf()
    const { persons } = family.tree.graph
    const living = family.living.map(({ row }) => persons[row].id)

    expect(living).toEqual(['root', 'dad', 'mum', 'uncle', 'aunt', 'farCousin'])
    expect(family.living[4].names).toEqual({
      given: ['ombria', 'lucia'],
      first: ['nandrel'],
      second: ['vexlantis'],
      isWhole: false,
    })
    expect(family.namesOf(family.living[4].row)).toBe(family.living[4].names)
  })

  it('test_under_a_policy_that_hides_their_names_no_living_person_is_kept', () => {
    expect(familyOf(redactLiving(visitingFamily(), 'hidden')).living).toEqual([])
  })

  it('test_the_sides_are_those_of_the_root_of_the_tree', () => {
    const family = familyOf()
    const side = (id: string) => family.sides[family.tree.graph.indexById.get(id)!]

    expect(family.tree.graph.persons[family.root].id).toBe('root')
    expect([side('uncle'), side('aunt'), side('farCousin')]).toEqual([
      PATERNAL_SIDE,
      MATERNAL_SIDE,
      0,
    ])
  })

  it('test_who_could_be_a_parent_is_worked_out_once_for_a_year', () => {
    const family = familyOf()
    const now = family.possibleParents(2026)

    expect(family.possibleParents(2026)).toBe(now)
    expect(family.possibleParents(2027)).not.toBe(now)
  })

  it('test_a_tree_that_serves_a_reserved_id_takes_nobody_from_outside', () => {
    const tree = visitingFamily()
    expect(familyOf(tree).takesOutsiders).toBe(true)

    tree.persons.push({ ...tree.persons[1], id: DEVICE_VIEWER_ID })
    expect(familyOf(tree).takesOutsiders).toBe(false)
  })

  it('test_a_root_the_tree_does_not_have_is_an_unknown_person', () => {
    expect(() => new VisitorFamily(annotateTree(visitingFamily()), 'nobody')).toThrow(
      UnknownPersonError
    )
  })
})
