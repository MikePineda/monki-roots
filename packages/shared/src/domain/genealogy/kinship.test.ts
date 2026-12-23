import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smallTree } from '../../testing/small_tree.ts'
import { GRANDPARENT_BRANCH } from './ancestor_paths.ts'
import { kinshipBetween, kinshipFrom } from './kinship.ts'
import { buildTreeGraph, UnknownPersonError } from './tree_graph.ts'

const couple = (person1Id: string, person2Id: string) => ({ person1Id, person2Id, marriage: null })

const graph = buildTreeGraph(
  smallTree(
    {
      me: { father: 'dad', mother: 'mum' },
      dad: { father: 'ff', mother: 'fm' },
      mum: { father: 'mf', mother: 'mm' },
      ff: { father: 'shared' },
      mm: { father: 'shared', mother: 'onlyMaternal' },
      sis: { father: 'dad', mother: 'mum' },
      halfBrother: { father: 'dad', mother: 'dadsEx' },
      maybeHalf: { father: 'dad' },
      son: { father: 'me' },
      granddaughter: { father: 'son' },
      aunt: { father: 'mf', mother: 'mm' },
      greatUncle: { father: 'shared' },
      cousin: { mother: 'aunt' },
      cousinsChild: { mother: 'cousin' },
      niece: { mother: 'sis' },
      stranger: {},
      partner: {},
      stepGrandmother: {},
      coParent: {},
      secondSon: { father: 'me', mother: 'coParent' },
    },
    { couples: [couple('me', 'partner'), couple('stepGrandmother', 'ff'), couple('dad', 'mum')] }
  )
)
const kinshipTo = kinshipFrom(graph, 'me')

test('test_the_root_is_self', () => {
  assert.deepEqual(kinshipTo('me'), { kind: 'self' })
})

test('test_a_parent_is_an_ancestor_with_a_side_and_no_grandparent_branch', () => {
  const parent = { kind: 'ancestor', generations: 1, grandparentBranches: 0 }
  assert.deepEqual(kinshipTo('dad'), { ...parent, side: 'paternal' })
  assert.deepEqual(kinshipTo('mum'), { ...parent, side: 'maternal' })
})

test('test_an_ancestor_through_both_parents_is_on_both_sides', () => {
  assert.deepEqual(kinshipTo('shared'), {
    kind: 'ancestor',
    generations: 3,
    side: 'both',
    grandparentBranches: GRANDPARENT_BRANCH.fathersFather | GRANDPARENT_BRANCH.mothersMother,
  })
  assert.deepEqual(kinshipTo('onlyMaternal'), {
    kind: 'ancestor',
    generations: 3,
    side: 'maternal',
    grandparentBranches: GRANDPARENT_BRANCH.mothersMother,
  })
})

test('test_descendants_carry_their_generations', () => {
  assert.deepEqual(kinshipTo('son'), { kind: 'descendant', generations: 1 })
  assert.deepEqual(kinshipTo('granddaughter'), { kind: 'descendant', generations: 2 })
})

test('test_siblings_share_both_parents', () => {
  assert.deepEqual(kinshipTo('sis'), { kind: 'sibling', half: false })
})

test('test_half_siblings_have_one_different_parent', () => {
  assert.deepEqual(kinshipTo('halfBrother'), { kind: 'sibling', half: true })
})

test('test_a_sibling_with_an_unknown_parent_is_not_called_half', () => {
  assert.deepEqual(kinshipTo('maybeHalf'), { kind: 'sibling', half: false })
})

test('test_the_same_two_parents_in_another_order_are_not_half', () => {
  const link = (childId: string, parentId: string) => ({
    ...{ childId, parentId, role: 'unknown' as const },
    ...{ lineage: 'biological' as const, preferred: true },
  })
  const tree = smallTree(
    { one: {}, two: {}, alone: {}, other: {}, a: {}, b: {}, c: {} },
    {
      links: [
        ...[link('one', 'a'), link('one', 'b'), link('two', 'b'), link('two', 'a')],
        ...[link('alone', 'b'), link('other', 'b'), link('other', 'c')],
      ],
    }
  )
  const to = kinshipFrom(buildTreeGraph(tree), 'one')
  assert.deepEqual(to('two'), { kind: 'sibling', half: false })
  assert.deepEqual(to('alone'), { kind: 'sibling', half: false })
  assert.deepEqual(to('other'), { kind: 'sibling', half: true })
})

test('test_the_sibling_of_an_ancestor_carries_the_generation_of_that_ancestor', () => {
  assert.deepEqual(kinshipTo('aunt'), { kind: 'ancestorSibling', generations: 1 })
  assert.deepEqual(kinshipTo('greatUncle'), { kind: 'ancestorSibling', generations: 2 })
})

test('test_a_partner_is_a_spouse', () => {
  assert.deepEqual(kinshipTo('partner'), { kind: 'spouse' })
})

test('test_the_partner_of_an_ancestor_who_is_no_ancestor_is_a_spouse_of_an_ancestor', () => {
  assert.deepEqual(kinshipTo('stepGrandmother'), { kind: 'spouseOfAncestor', generations: 2 })
})

test('test_other_relatives_are_up_and_down_from_the_nearest_common_ancestor', () => {
  assert.deepEqual(kinshipTo('cousin'), { kind: 'cousinOrOther', up: 2, down: 2 })
  assert.deepEqual(kinshipTo('cousinsChild'), { kind: 'cousinOrOther', up: 2, down: 3 })
  assert.deepEqual(kinshipTo('niece'), { kind: 'cousinOrOther', up: 1, down: 2 })
})

test('test_persons_without_a_common_ancestor_are_unrelated', () => {
  assert.deepEqual(kinshipTo('stranger'), { kind: 'unrelated' })
})

test('test_a_shared_child_without_a_couple_record_does_not_make_a_spouse', () => {
  assert.deepEqual(kinshipTo('coParent'), { kind: 'unrelated' })
})

test('test_kinship_between_two_persons_answers_for_one_pair', () => {
  assert.deepEqual(kinshipBetween(graph, 'cousin', 'me'), {
    kind: 'cousinOrOther',
    up: 2,
    down: 2,
  })
  assert.throws(() => kinshipBetween(graph, 'me', 'nobody'), UnknownPersonError)
})
