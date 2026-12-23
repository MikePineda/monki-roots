import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smallTree } from '../../../testing/small_tree.ts'
import { syntheticTree } from '../../../testing/synthetic_tree.ts'
import type { SmallTreePerson } from '../../../testing/small_tree.ts'
import { buildTreeGraph } from '../tree_graph.ts'
import { ancestorSurnames } from './ancestor_surnames.ts'
import { findSurname } from './find_surname.ts'
import { paternalSurname } from './paternal_surname.ts'
import { surnameThread } from './surname_thread.ts'
import { surnamesByGeneration } from './surnames_by_generation.ts'
import { surnamesInOrder } from './surnames_in_order.ts'

const graphOf = (persons: Record<string, SmallTreePerson>) => buildTreeGraph(smallTree(persons))

/** The surname of `top`, whose children have these fields, and what tells it. */
function fatherOfChildren(field: string, ...children: string[]) {
  const graph = graphOf({
    top: { surname: field },
    ...Object.fromEntries(
      children.map((surname, at) => [`c${at}`, { surname, father: 'top', mother: 'mum' }])
    ),
  })
  const { surname, basis } = paternalSurname(graph, 'top')!
  return [surname, basis]
}

/** The same for a mother; `father` is the field of the father of all of them. */
function motherOfChildren(field: string, father: string | null, ...children: string[]) {
  const graph = graphOf({
    top: { surname: field },
    dad: { surname: father ?? '' },
    ...Object.fromEntries(
      children.map((surname, at) => [`c${at}`, { surname, father: 'dad', mother: 'top' }])
    ),
  })
  const { surname, basis } = paternalSurname(graph, 'top')!
  return [surname, basis]
}

test('test_the_top_of_a_line_is_split_by_what_the_children_carry', () => {
  assert.deepEqual(fatherOfChildren('Glim Tarn', 'Glim Fizz'), ['Glim', 'children'])
  assert.deepEqual(fatherOfChildren('Glim Tarn', 'GLÍM Fizz', '', 'Glim Tarn'), [
    'Glim',
    'children',
  ])
  assert.deepEqual(fatherOfChildren('de la Glim y Tarn', 'de la Glim y Fizz'), [
    'de la Glim',
    'children',
  ])
  assert.deepEqual(motherOfChildren('Fizz Quandrel', 'Glim Tarn', 'Glim Fizz'), [
    'Fizz',
    'children',
  ])
  assert.deepEqual(motherOfChildren('del Fizz Quandrel', 'Glim', 'Glim y del Fizz', 'Glim'), [
    'del Fizz',
    'children',
  ])
})

test('test_a_mother_confirms_the_second_surname_when_the_father_is_unknown', () => {
  const graph = graphOf({
    orphan: { surname: 'Glim y FÍZZ', mother: 'mum' },
    nameless: { surname: 'Glim Fizz', father: 'dad', mother: 'mum' },
    known: { surname: 'Glim Fizz', father: 'other', mother: 'mum' },
    same: { surname: 'Fizz', mother: 'mum' },
    dangling: { surname: 'de la Fizz', mother: 'mum' },
    dad: { surname: '' },
    other: { surname: 'Vexla' },
    mum: { surname: 'Fizz Quandrel', father: 'abuelo' },
    abuelo: { surname: 'Fizz' },
  })
  assert.deepEqual(paternalSurname(graph, 'orphan'), {
    ...{ surname: 'Glim', key: 'glim', recorded: 'Glim y FÍZZ', basis: 'mother' },
    maternal: { surname: 'FÍZZ', key: 'fizz', confirmed: true },
  })
  const answer = (id: string) => {
    const { surname, basis } = paternalSurname(graph, id)!
    return [surname, basis]
  }
  assert.deepEqual(answer('nameless'), ['Glim', 'mother'])
  assert.deepEqual(answer('known'), ['Glim Fizz', 'whole'])
  assert.deepEqual(answer('same'), ['Fizz', 'whole'])
  assert.deepEqual(answer('dangling'), ['de la Fizz', 'whole'])
})

test('test_the_mother_is_asked_before_the_children', () => {
  const graph = graphOf({
    child: { surname: 'Glim Tarn Vexla', father: 'top' },
    top: { surname: 'Glim Tarn Fizz', mother: 'mum' },
    mum: { surname: 'Tarn Fizz' },
  })
  assert.equal(paternalSurname(graph, 'top')?.basis, 'mother')
  assert.equal(paternalSurname(graph, 'top')?.surname, 'Glim')
  assert.equal(paternalSurname(graph, 'child')?.surname, 'Glim')
})

test('test_a_child_with_another_surname_says_nothing_about_the_fathers', () => {
  assert.deepEqual(fatherOfChildren('Glim Tarn', 'Glim Fizz', 'Vexla Fizz'), ['Glim', 'children'])
  assert.deepEqual(fatherOfChildren('Glim Tarn', 'Vexla Fizz'), ['Glim Tarn', 'whole'])
})

test('test_the_field_of_a_father_and_his_child_give_one_surname_to_both', () => {
  const graph = graphOf({
    me: { surname: 'Glim Zuvex', father: 'dad' },
    dad: { surname: 'Glim Tarn', father: 'grandpa' },
    grandpa: { surname: 'Glim Fizz', father: 'founder' },
    founder: { surname: 'Quazz' },
  })
  const { surnames, totals } = ancestorSurnames(graph, 'me')

  assert.deepEqual(
    surnames.map(({ surname, ancestors, longestThread: { generations } }) => [
      ...[surname, ancestors, generations],
    ]),
    [
      ['Glim', 2, 2],
      ['Quazz', 1, 1],
    ]
  )
  assert.equal(totals.distinct, 2)
  const own = paternalSurname(graph, 'grandpa')!
  assert.deepEqual([own.surname, own.recorded, own.basis], ['Glim', 'Glim Fizz', 'children'])
})

test('test_no_thread_is_longer_than_its_surname_has_carriers', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const tree = syntheticTree({ seed, personCount: 300, depth: 9, twoSurnames: true })
    const { surnames } = ancestorSurnames(buildTreeGraph(tree), tree.rootPersonId, { limit: 300 })
    for (const { surname, ancestors, longestThread } of surnames) {
      assert.ok(longestThread.generations <= ancestors, `${seed}: ${surname}`)
    }
  }
})

test('test_children_who_disagree_leave_the_field_whole', () => {
  assert.deepEqual(fatherOfChildren('Glim Tarn', ''), ['Glim Tarn', 'whole'])
  assert.deepEqual(fatherOfChildren('Glim Tarn'), ['Glim Tarn', 'whole'])
  assert.deepEqual(motherOfChildren('Fizz Quandrel', 'Glim', 'Glim Fizz', 'Glim Vexla'), [
    'Fizz Quandrel',
    'whole',
  ])
})

test('test_a_mother_is_split_only_by_children_whose_father_is_told_apart', () => {
  assert.deepEqual(motherOfChildren('Fizz Quandrel', null, 'Glim Fizz'), ['Fizz Quandrel', 'whole'])
  assert.deepEqual(motherOfChildren('Fizz Quandrel', 'Vexla', 'Glim Fizz'), [
    'Fizz Quandrel',
    'whole',
  ])
  assert.deepEqual(motherOfChildren('Fizz Quandrel', 'Glim', 'Glim'), ['Fizz Quandrel', 'whole'])
})

test('test_a_particle_is_never_left_dangling_by_the_children_rule', () => {
  for (const [field, child] of [
    ['de la Tarn', 'de la Fizz'],
    ['Duke of Tarn', 'Duke of Fizz'],
    ['San Yortu', 'San Quimbo'],
    ['Glim de Tarn', 'Glim de Fizz'],
  ]) {
    assert.deepEqual(fatherOfChildren(field, child), [field, 'whole'])
  }
  assert.deepEqual(motherOfChildren('de Fizz', 'Glim', 'Glim de'), ['de Fizz', 'whole'])
})

test('test_the_top_of_a_line_and_the_children_share_one_surname_everywhere', () => {
  const graph = graphOf({
    me: { surname: 'Glim Fizz', father: 'f', mother: 'm' },
    f: { surname: 'Glim Vexla', father: 'top' },
    top: { surname: 'Glim Tarn' },
    m: { surname: 'Fizz Quandrel' },
  })
  const { totals, surnames } = ancestorSurnames(graph, 'me')
  assert.deepEqual(
    surnames.map(({ key, ancestors }) => [key, ancestors]),
    [
      ['glim', 2],
      ['fizz', 1],
    ]
  )
  assert.equal(totals.distinct, 2)
  assert.equal(findSurname(graph, 'me', 'tarn').total, 0)
  assert.equal(findSurname(graph, 'me', 'glim').surnames[0].ancestors, 2)
  assert.equal(surnamesByGeneration(graph, 'me')[1].top[0].key, 'glim')
  const [first] = surnamesInOrder(graph, 'me', 2).surnames!
  assert.deepEqual([first.surname, first.recorded, first.basis], ['Glim', 'Glim Tarn', 'children'])
})

test('test_a_thread_has_one_surname_up_to_the_top_of_its_line', () => {
  const graph = graphOf({
    me: { surname: 'Glim Fizz', father: 'f' },
    f: { surname: 'Glim Vexla', father: 'top' },
    top: { surname: 'Glim Tarn', father: 'nameless' },
    nameless: { surname: '' },
  })
  const thread = surnameThread(graph, 'me')!
  assert.deepEqual(
    thread.steps.map(({ personId, recorded }) => [personId, recorded]),
    [
      ['me', 'Glim Fizz'],
      ['f', 'Glim Vexla'],
      ['top', 'Glim Tarn'],
    ]
  )
  assert.deepEqual(thread.end, { reason: 'father_without_surname', fatherId: 'nameless' })
  assert.equal(surnameThread(graph, 'top')?.key, thread.key)
  assert.deepEqual(thread.spellings, ['Glim'])
})
