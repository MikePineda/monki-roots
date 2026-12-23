import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smallEvent } from '../../../testing/small_event.ts'
import { smallTree } from '../../../testing/small_tree.ts'
import type { SmallTreePerson } from '../../../testing/small_tree.ts'
import { redactLiving } from '../living_redaction.ts'
import { buildTreeGraph } from '../tree_graph.ts'
import { bornOnTheViewersDay } from './born_on_the_viewers_day.ts'

const factOf = (persons: Record<string, SmallTreePerson>) =>
  bornOnTheViewersDay(buildTreeGraph(smallTree(persons)), 'me')
const born = (formal: string) => ({ born: smallEvent(formal) })

test('test_ancestors_born_on_the_day_are_counted_and_the_first_is_named', () => {
  const fact = factOf({
    me: { father: 'dad', mother: 'mum', living: true, ...born('+2000-02-03') },
    dad: { father: 'gramps', ...born('+1970-02-03') },
    mum: { father: 'x', ...born('+1971-02-04') },
    gramps: born('+1940-02-03'),
    x: born('A+1900-02-03'),
    stranger: born('+1800-02-03'),
  })
  assert.deepEqual(fact, {
    kind: 'born_on_the_viewers_day',
    month: 2,
    day: 3,
    count: 2,
    person: { id: 'gramps', name: 'gramps' },
    year: 1940,
  })
})

test('test_among_equals_the_smallest_id_wins', () => {
  const same = born('+1900-02-03')
  const fact = factOf({ me: { father: 'b', mother: 'a', ...same }, b: same, a: same })
  assert.equal(fact?.person.id, 'a')
})

test('test_a_living_ancestor_is_not_told', () => {
  const same = born('+1960-02-03')
  assert.equal(factOf({ me: { father: 'dad', ...same }, dad: { living: true, ...same } }), null)
})

test('test_a_fact_the_tree_cannot_answer_is_null', () => {
  const dad = born('+1970-02-03')
  for (const own of ['+2000-02', '+2000', 'A+2000-02-03', '+2000-03-03']) {
    assert.equal(factOf({ me: { father: 'dad', ...born(own) }, dad }), null, own)
  }
  assert.equal(factOf({ me: { father: 'dad' }, dad }), null)
  // A living viewer whose dates are redacted.
  const tree = smallTree({ me: { father: 'dad', living: true, ...dad }, dad })
  assert.notEqual(bornOnTheViewersDay(buildTreeGraph(tree), 'me'), null)
  const redacted = buildTreeGraph(redactLiving(tree, 'name_only'))
  assert.equal(bornOnTheViewersDay(redacted, 'me'), null)
})
