import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smallTree } from '../../../testing/small_tree.ts'
import { buildTreeGraph } from '../tree_graph.ts'
import { rememberLastViewer } from './last_viewer_memo.ts'

const family = () => buildTreeGraph(smallTree({ me: { father: 'dad' } }))

test('test_the_same_question_is_answered_once', () => {
  const asked: string[] = []
  const answer = rememberLastViewer((_, viewerId) => asked.push(viewerId))
  const graph = family()

  assert.deepEqual([answer(graph, 'me'), answer(graph, 'me')], [1, 1])
  assert.deepEqual(asked, ['me'])
})

test('test_another_viewer_or_another_tree_is_another_question', () => {
  const answer = rememberLastViewer((graph, viewerId) => ({ graph, viewerId }))
  const [first, second] = [family(), family()]

  assert.equal(answer(first, 'me').viewerId, 'me')
  assert.equal(answer(first, 'dad').viewerId, 'dad')
  assert.equal(answer(second, 'dad').graph, second)
  assert.equal(answer(first, 'me').viewerId, 'me')
})

test('test_a_question_that_throws_is_not_remembered', () => {
  let calls = 0
  const answer = rememberLastViewer(() => {
    calls++
    throw new Error('no')
  })
  const graph = family()
  assert.throws(() => answer(graph, 'me'))
  assert.throws(() => answer(graph, 'me'))
  assert.equal(calls, 2)
})
