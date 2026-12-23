import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smallTree } from '../../../testing/small_tree.ts'
import { buildTreeGraph } from '../tree_graph.ts'
import { longestLivedAncestor } from './longest_lived_ancestor.ts'

test('test_the_longest_life_wins_and_an_impossible_one_does_not_count', () => {
  const graph = buildTreeGraph(
    smallTree({
      me: { father: 'dad', mother: 'mum' },
      dad: { father: 'myth', born: 1850, died: 1941, givenName: 'Krellan' },
      mum: { born: 1850, died: 1900 },
      myth: { born: 100, died: 900 },
      stranger: { born: 1800, died: 1915 },
    })
  )

  assert.deepEqual(longestLivedAncestor(graph, 'me'), {
    kind: 'longest_lived_ancestor',
    person: { id: 'dad', name: 'Krellan' },
    age: 91,
    documented: false,
  })
})

test('test_a_lifespan_above_110_years_is_ignored_as_a_data_error', () => {
  const ageOf = (died: number) => {
    const persons = { me: { father: 'dad', mother: 'mum' }, dad: { born: 1700, died } }
    const mum = { born: 1700, died: 1760 }
    return longestLivedAncestor(buildTreeGraph(smallTree({ ...persons, mum })), 'me')?.age
  }
  assert.deepEqual([ageOf(1810), ageOf(1811), ageOf(1819)], [110, 60, 60])
})

const recordOf = (sources: Record<string, number | null>) =>
  longestLivedAncestor(
    buildTreeGraph(
      smallTree({
        me: { father: 'dad', mother: 'mum' },
        dad: { born: 1700, died: 1810, sources: sources.dad },
        mum: { mother: 'gran', born: 1700, died: 1780, sources: sources.mum },
        gran: { born: 1650, died: 1720, sources: sources.gran },
      })
    ),
    'me'
  )

test('test_a_documented_record_wins_over_an_undocumented_one', () => {
  for (const dad of [0, null]) {
    const fact = recordOf({ dad, mum: 2, gran: 9 })
    assert.deepEqual([fact?.person.id, fact?.age, fact?.documented], ['mum', 80, true])
  }
  assert.equal(recordOf({ dad: 1, mum: 1 })?.person.id, 'dad')
})

test('test_without_documented_persons_the_record_falls_back_and_says_so', () => {
  const fact = recordOf({ dad: 0, mum: null })
  assert.deepEqual([fact?.person.id, fact?.age, fact?.documented], ['dad', 110, false])
})

test('test_a_fact_the_tree_cannot_answer_is_null', () => {
  const graph = buildTreeGraph(
    smallTree({ me: { father: 'dad', born: 1900, died: 1990 }, dad: { born: 1850 } })
  )

  assert.equal(longestLivedAncestor(graph, 'me'), null)
})
