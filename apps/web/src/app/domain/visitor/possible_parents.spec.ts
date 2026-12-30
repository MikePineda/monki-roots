import { annotateTree, withLegendCutoff, type TreeData } from '@monkiroots/shared'
import { smallEvent, smallTree } from '@monkiroots/shared/testing'
import { visitingFamily } from '../../../testing/visiting-family'
import { AS_GRANDPARENT, AS_PARENT, firstSurnameKeys, isFirstSurname } from './possible_parents'
import { VisitorFamily } from './visitor_family'

const TODAY = 2026
const familyOf = (tree: TreeData) => new VisitorFamily(annotateTree(tree), tree.rootPersonId)
const canOf = (family: VisitorFamily, thisYear = TODAY) => {
  const { can } = family.possibleParents(thisYear)
  return (id: string) => can[family.tree.graph.indexById.get(id)!]
}

describe('who of a tree could be a parent of somebody alive', () => {
  const family = familyOf(visitingFamily())
  const can = canOf(family)

  it('test_the_living_and_the_recently_dead_could_be_a_parent_and_a_grandparent', () => {
    for (const id of ['dad', 'aunt', 'grandpa', 'grandma', 'greatGrandpa', 'lateTavrik']) {
      expect(can(id), id).toBe(AS_PARENT | AS_GRANDPARENT)
    }
  })

  it('test_somebody_too_old_for_a_living_child_may_still_have_a_living_grandchild', () => {
    expect(can('elder')).toBe(AS_GRANDPARENT)
  })

  it('test_somebody_older_still_could_be_neither', () => {
    expect(can('oldPa')).toBe(0)
    expect(can('oldMa')).toBe(0)
  })

  it('test_a_birth_that_cannot_be_true_makes_nobody_a_better_candidate', () => {
    const contradicted = familyOf(
      smallTree({
        old: { surname: 'Glimworth', born: 1800, died: 2015 },
        unknown: { surname: 'Glimworth', born: smallEvent('-9998'), died: 2015 },
        right: { surname: 'Glimworth', born: 1955, died: 2015 },
        written: { surname: 'Glimworth', born: 1800 },
      })
    )
    const { bornAgo } = contradicted.possibleParents(TODAY)

    // No more than with that birth alone: a grandparent at the very most, and among the last.
    expect(['old', 'written'].map(canOf(contradicted))).toEqual([AS_GRANDPARENT, AS_GRANDPARENT])
    expect([...bornAgo].filter((years) => years === TODAY - 1800)).toHaveLength(2)
    expect(canOf(contradicted)('unknown')).toBe(0)
    expect(canOf(contradicted)('right')).toBe(AS_PARENT | AS_GRANDPARENT)
  })

  it('test_nobody_from_before_the_legend_cutoff_is_among_them', () => {
    expect(can('mythPa')).toBe(0)
    // Whatever the span of the years would say: a tree may set its cutoff late.
    const late = new VisitorFamily(withLegendCutoff(annotateTree(visitingFamily()), 1900), 'root')

    expect(canOf(late)('greatGrandpa')).toBe(0)
    expect(canOf(late)('grandpa')).toBe(AS_PARENT | AS_GRANDPARENT)
  })

  it('test_the_answer_moves_with_the_year_and_is_kept_for_it', () => {
    expect(canOf(family, 2011)('elder')).toBe(AS_GRANDPARENT)
    expect(canOf(family, 2010)('elder')).toBe(AS_PARENT | AS_GRANDPARENT)
    expect(family.possibleParents(TODAY)).toBe(family.possibleParents(TODAY))
  })

  it('test_somebody_without_a_date_counts_by_how_far_above_the_root_they_are', () => {
    const undated = familyOf(
      smallTree({
        root: { father: 'one', living: true },
        one: { father: 'two' },
        two: { father: 'three' },
        three: { father: 'four' },
        four: { father: 'five' },
        five: {},
        stranger: {},
      })
    )
    const of = canOf(undated)

    expect(['one', 'two', 'three'].map(of)).toEqual([3, 3, 3])
    expect(of('four')).toBe(AS_GRANDPARENT)
    expect(of('five')).toBe(0)
    expect(of('stranger')).toBe(0)
  })

  it('test_a_child_of_the_family_is_nobodys_parent_yet', () => {
    const young = familyOf(
      smallTree({
        root: { living: true, father: 'dad' },
        dad: { living: true, born: 1984 },
        sister: { living: true, father: 'dad', born: 1996 },
        brother: { living: true, father: 'dad', born: 1997 },
        niece: { living: true, father: 'brother', born: 2015 },
        // Nothing is recorded of this one: a relative without a child may still be a parent.
        cousin: { living: true, father: 'dad' },
        lost: { father: 'dad', born: 1900, died: 1908 },
      })
    )
    const of = canOf(young)

    expect(of('dad')).toBe(AS_PARENT | AS_GRANDPARENT)
    // Twelve at the birth of somebody who is eighteen today, and no grandparent of one.
    expect(of('sister')).toBe(AS_PARENT)
    expect(of('brother')).toBe(0)
    expect(of('niece')).toBe(0)
    expect(of('cousin')).toBe(AS_PARENT | AS_GRANDPARENT)
    expect(of('lost')).toBe(0)
  })

  it('test_a_place_in_the_family_without_a_record_is_nobodys_parent', () => {
    const tree = visitingFamily()
    tree.persons.push({ ...tree.persons[1], id: 'place' })
    const annotated = annotateTree(tree)
    const recorded = familyOf(tree)
    // The same tree, whose last person is a place and no record.
    const placed = new VisitorFamily(
      { ...annotated, graph: { ...annotated.graph, recordedPersons: tree.persons.length - 1 } },
      tree.rootPersonId
    )
    const listed = (family: VisitorFamily) =>
      family.possibleParents(TODAY).byFirstSurname.get('glimworth')!.length

    expect(canOf(recorded)('place')).toBe(AS_PARENT | AS_GRANDPARENT)
    expect(canOf(placed)('place')).toBe(0)
    expect(listed(placed)).toBe(listed(recorded) - 1)
  })

  it('test_they_are_found_by_their_first_surname_without_particles', () => {
    const { byFirstSurname } = family.possibleParents(TODAY)
    const ids = (key: string) =>
      (byFirstSurname.get(key) ?? []).map((row) => family.tree.graph.persons[row].id)

    expect(ids('nandrel')).toEqual(['mum', 'aunt', 'mumsDad'])
    expect(ids('morplington')).toEqual(['wobPa'])
    // A field that nobody could split is found by each of its beginnings.
    expect(ids('wobble')).toEqual(['wobMa'])
    expect(ids('wobble thorn')).toEqual(['wobMa'])
    expect(ids('thorn')).toEqual([])
    // Nobody who cannot be a parent is in it.
    expect(ids('ombravel')).toEqual([])
    expect(ids('quandrel')).toEqual([])
  })

  it('test_a_first_surname_has_one_key_unless_nobody_could_split_its_field', () => {
    const names = { given: ['x'], second: [] as string[] }

    expect(firstSurnameKeys({ ...names, first: ['krell'], isWhole: false })).toEqual(['krell'])
    expect(firstSurnameKeys({ ...names, first: ['a', 'b'], isWhole: false })).toEqual(['a b'])
    expect(firstSurnameKeys({ ...names, first: ['a', 'b'], isWhole: true })).toEqual(['a', 'a b'])
    expect(firstSurnameKeys({ ...names, first: [], isWhole: false })).toEqual([])
    // Asked of one text, the answer is the same.
    const whole = { ...names, first: ['a', 'b'], isWhole: true }
    expect(['a', 'a b', 'b'].map((text) => isFirstSurname(text, whole))).toEqual([
      true,
      true,
      false,
    ])
    const one = { ...names, first: ['krell'], isWhole: false }
    expect(['krell', 'a'].map((text) => isFirstSurname(text, one))).toEqual([true, false])
    expect(isFirstSurname('', { ...names, first: [], isWhole: false })).toBe(false)
  })
})
