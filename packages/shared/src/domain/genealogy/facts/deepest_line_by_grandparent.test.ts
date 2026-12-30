import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smallTree } from '../../../testing/small_tree.ts'
import { buildTreeGraph } from '../tree_graph.ts'
import { deepestLineByGrandparent } from './deepest_line_by_grandparent.ts'

const family = (grandmaIsLiving: boolean) =>
  buildTreeGraph(
    smallTree({
      me: { father: 'dad', mother: 'mum' },
      dad: { father: 'grandpa' },
      mum: { mother: 'grandma' },
      grandma: { father: 'x', givenName: 'Brisella', living: grandmaIsLiving },
      x: { father: 'y' },
    })
  )

test('test_the_deepest_line_names_its_grandparent', () => {
  assert.deepEqual(deepestLineByGrandparent(family(false), 'me'), {
    kind: 'deepest_line_by_grandparent',
    branch: 'mothersMother',
    grandparent: { id: 'grandma', name: 'Brisella' },
    grandparentGender: 'female',
    generations: 4,
  })
})

test('test_a_living_grandparent_is_told_by_the_branch_only', () => {
  const fact = deepestLineByGrandparent(family(true), 'me')

  assert.equal(fact?.branch, 'mothersMother')
  assert.equal(fact?.grandparent, null)
})

test('test_a_fact_the_tree_cannot_answer_is_null', () => {
  const tied = smallTree({
    me: { father: 'dad', mother: 'mum' },
    dad: { father: 'a' },
    mum: { father: 'b' },
  })

  assert.equal(deepestLineByGrandparent(buildTreeGraph(tied), 'me'), null)
  assert.equal(deepestLineByGrandparent(buildTreeGraph(tied), 'dad'), null)
})
