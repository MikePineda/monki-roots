import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smallEvent, smallPlaces } from '../../testing/small_event.ts'
import { smallTree } from '../../testing/small_tree.ts'
import { lineEnds } from './line_ends.ts'
import { buildTreeGraph } from './tree_graph.ts'

const graph = buildTreeGraph(
  smallTree(
    {
      me: { father: 'dad', mother: 'mum', born: 1900 },
      dad: { father: 'gramps', mother: 'gran' },
      mum: { father: 'gramps' },
      gramps: { mother: 'old', born: 1830 },
      gran: { born: smallEvent('+1840', 'XA?'), sources: 2 },
      old: { died: 1400 },
      stranger: { father: 'other' },
    },
    { places: smallPlaces('XA?') }
  )
)

test('test_a_line_ends_where_no_parent_is_recorded', () => {
  assert.deepEqual(lineEnds(graph, 'me').ends, [
    {
      person: 'gran',
      generation: 2,
      branch: 2,
      year: { year: 1840, isEstimate: false },
      country: { countryCode: 'XA', approximate: true },
      reliability: 'documented',
    },
    {
      person: 'old',
      generation: 3,
      branch: 5,
      year: { year: 1400, isEstimate: false },
      country: null,
      reliability: 'legendary',
    },
  ])
})

test('test_half_known_parents_are_reported_apart', () => {
  const { halfOpen } = lineEnds(graph, 'me')
  assert.deepEqual(
    halfOpen.map(({ person, missing, generation }) => [person, missing, generation]),
    [
      ['mum', 'mother', 1],
      ['gramps', 'father', 2],
    ]
  )
  assert.deepEqual(halfOpen[0].year, { year: 1870, isEstimate: true })
})

test('test_each_branch_has_its_totals', () => {
  assert.deepEqual(lineEnds(graph, 'me').byBranch, {
    fathersFather: { ends: 1, halfOpen: 1 },
    fathersMother: { ends: 1, halfOpen: 0 },
    mothersFather: { ends: 1, halfOpen: 1 },
    mothersMother: { ends: 0, halfOpen: 0 },
  })
})

test('test_the_nearest_go_first_and_equals_by_id', () => {
  const tree = smallTree({ me: { father: 'b', mother: 'a' } })
  const { ends } = lineEnds(buildTreeGraph(tree), 'me')
  assert.deepEqual(
    ends.map(({ person }) => person),
    ['a', 'b']
  )
})

test('test_the_cutoff_decides_what_is_legendary', () => {
  const reliabilityOf = (cutoff: number) => lineEnds(graph, 'me', cutoff).ends[1].reliability
  assert.deepEqual([reliabilityOf(1300), reliabilityOf(1401)], ['unsourced', 'legendary'])
})

test('test_nothing_is_estimated_about_the_living', () => {
  const tree = smallTree({ me: { father: 'dad', born: 1900 }, dad: { living: true } })
  assert.equal(lineEnds(buildTreeGraph(tree), 'me').ends[0].year, null)
})

test('test_a_viewer_without_parents_has_no_ends', () => {
  const { ends, halfOpen } = lineEnds(buildTreeGraph(smallTree({ me: {} })), 'me')
  assert.deepEqual([ends, halfOpen], [[], []])
})

test('test_a_line_that_ends_in_a_place_out_of_its_time_ends_in_no_country', () => {
  const countryOf = (formal: string) => {
    const tree = smallTree(
      { me: { father: 'old' }, old: { born: smallEvent(formal, 'BR') } },
      { places: smallPlaces('BR') }
    )
    return lineEnds(buildTreeGraph(tree), 'me').ends[0].country
  }
  assert.equal(countryOf('+0500'), null)
  assert.deepEqual(countryOf('+1500'), { countryCode: 'BR', approximate: false })
})
