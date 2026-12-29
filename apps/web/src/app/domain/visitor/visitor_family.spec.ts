import { annotateTree, redactLiving, UnknownPersonError } from '@monkiroots/shared'
import { smallTree } from '@monkiroots/shared/testing'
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

  it('test_namesakes_have_one_name_key_however_their_records_split_the_surnames', () => {
    const named = (givenName: string, surname: string) => ({ living: true, givenName, surname })
    const tree = smallTree({
      root: named('Zelpha', 'Glimworth'),
      // Her father tells where the first surname ends; nobody tells for her namesake.
      split: { ...named('Carla', 'Wexby Thorn'), father: 'pa' },
      pa: { givenName: 'Anselm', surname: 'Wexby' },
      whole: named('carla', 'WEXBY de la Thorn'),
      shorter: named('Carla', 'Wexby'),
      turned: named('Carla', 'Thorn Wexby'),
      longer: named('Carla Petra', 'Wexby Thorn'),
      unnamed: { living: true, givenName: '', surname: '' },
    })
    const family = familyOf(tree)
    const key = (id: string) => family.nameKeyOf(tree.persons.findIndex((p) => p.id === id))

    expect(key('split')).toBe('carla|wexby thorn')
    expect(key('whole')).toBe(key('split'))
    for (const other of ['shorter', 'turned', 'longer', 'pa', 'root']) {
      expect(key(other), other).not.toBe(key('split'))
    }
    expect(key('unnamed')).toBe('')
  })

  it('test_the_family_somebody_made_is_their_partners_children_and_grandchildren_each_once', () => {
    const family = familyOf()
    const { persons, indexById } = family.tree.graph
    const made = (id: string) => family.madeBy(indexById.get(id)!).map((row) => persons[row].id)

    expect(made('grandpa')).toEqual(['grandma', 'dad', 'uncle', 'root'])
    expect(made('dad')).toEqual(['mum', 'root'])
    expect(made('root')).toEqual([])
  })

  it('test_under_a_policy_that_hides_their_names_no_living_person_is_kept', () => {
    expect(familyOf(redactLiving(visitingFamily(), 'hidden')).living).toEqual([])
  })

  it('test_a_place_in_the_family_without_a_record_is_nobody_a_name_may_be', () => {
    const tree = visitingFamily()
    // Somebody living with a name, as the father of the root has one.
    tree.persons.push({ ...tree.persons[1], id: 'place' })
    const annotated = annotateTree(tree)
    const ids = (family: VisitorFamily) =>
      family.living.map(({ row }) => family.tree.graph.persons[row].id)
    const placed = new VisitorFamily(
      { ...annotated, graph: { ...annotated.graph, recordedPersons: tree.persons.length - 1 } },
      tree.rootPersonId
    )

    expect(ids(familyOf(tree))).toContain('place')
    expect(ids(placed)).not.toContain('place')
  })

  it('test_who_is_beside_somebody_and_the_generations_are_read_once', () => {
    const family = familyOf()
    const row = (id: string) => family.tree.graph.indexById.get(id)!

    expect(family.besideOf(row('grandpa'))).toEqual([row('grandma')])
    expect(family.besideOf(row('grandpa'))).toBe(family.besideOf(row('grandpa')))
    expect(family.generations[row('grandpa')]).toBe(2)
    expect(family.generations).toBe(family.generations)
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
