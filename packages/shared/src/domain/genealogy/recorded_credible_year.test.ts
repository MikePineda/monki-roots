import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smallEvent, smallPlaces } from '../../testing/small_event.ts'
import { smallTree } from '../../testing/small_tree.ts'
import type { SmallTreePerson } from '../../testing/small_tree.ts'
import { annotateTree } from '../explorer/annotated_tree.ts'
import { personBrief } from '../explorer/person_brief.ts'
import { typicalYear } from '../journey/typical_year.ts'
import { longestLivedAncestor } from './facts/longest_lived_ancestor.ts'
import { oldestAncestor } from './facts/oldest_ancestor.ts'
import { ageAtDeath, parentAgeAtBirth } from './lifespan.ts'
import { lineEnds } from './line_ends.ts'
import { longestLines } from './longest_lines.ts'
import { originsByCentury, originsByCountry } from './origins.ts'
import { credibleEventYear, recordedCredibleYear } from './recorded_credible_year.ts'
import { ancestorSurnames } from './surnames/ancestor_surnames.ts'
import { surnameThread } from './surnames/surname_thread.ts'
import { treeStats } from './tree_stats.ts'

/** `myth` has a placeholder, `old` a limit of our days. Both had children in the Middle Ages. */
const tree = annotateTree(
  smallTree(
    {
      me: { father: 'dad', born: 1100, surname: 'Glimworth' },
      dad: { father: 'old', born: 1070, died: 1130, surname: 'Glimworth' },
      old: { father: 'myth', died: smallEvent('/+2020'), surname: 'Glimworth' },
      myth: { born: smallEvent('-9998', 'XA'), died: 1005, surname: 'Glimworth' },
    },
    { places: smallPlaces('XA') }
  )
)
const { graph } = tree
const row = (id: string) => graph.indexById.get(id)!

test('test_a_recorded_year_that_cannot_be_true_is_left_out', () => {
  assert.equal(credibleEventYear(graph, row('myth'), 'birth'), null)
  assert.equal(recordedCredibleYear(graph, row('myth')), 1005)
  assert.equal(recordedCredibleYear(graph, row('old')), null)
  assert.equal(recordedCredibleYear(graph, row('dad')), 1070)
})

test('test_no_fact_nor_number_of_the_tree_comes_from_a_placeholder', () => {
  assert.deepEqual(oldestAncestor(graph, 'me')?.year, { year: 1005, isEstimate: false })
  assert.equal(longestLivedAncestor(graph, 'me')?.age, 60)
  assert.deepEqual(treeStats(graph, 'me').earliest, { year: 1005, personId: 'myth' })
  assert.equal(longestLines(graph, 'me').overall[0].lastYear, 1005)
  assert.deepEqual(lineEnds(graph, 'me').ends[0].year, { year: 945, isEstimate: true })
  assert.deepEqual(typicalYear(graph, [graph.persons[row('myth')]]), {
    ...{ year: 945, isEstimate: true },
  })
})

test('test_the_centuries_of_a_surname_and_of_a_country_are_credible', () => {
  const { surnames } = ancestorSurnames(graph, 'me')
  assert.deepEqual(surnames[0].centuries, { from: 11, to: 11 })
  assert.equal(surnameThread(graph, 'me')?.earliestDated?.year?.year ?? null, null)
  assert.deepEqual(originsByCentury(graph, 'me'), [])
  assert.equal(originsByCountry(graph, 'me')[0].earliestYear, null)
})

test('test_a_list_says_when_somebody_lived_and_not_what_was_typed', () => {
  const brief = (id: string) => {
    const { birth, death, year } = personBrief(tree, row(id))
    return { birth, death, year }
  }
  assert.deepEqual(brief('old'), {
    birth: null,
    death: null,
    year: { year: 1040, isEstimate: true },
  })
  assert.deepEqual(brief('myth').birth, null)
  assert.deepEqual(brief('myth').death, { year: 1005, isEstimate: false })
})

test('test_a_limit_is_told_only_when_it_places_somebody_and_as_an_estimate', () => {
  const briefOf = (persons: Record<string, SmallTreePerson>) => {
    const family = annotateTree(smallTree(persons))
    const { birth, death } = personBrief(family, family.graph.indexById.get('old')!)
    return [birth, death]
  }
  const limit = smallEvent('/+2020')
  assert.deepEqual(briefOf({ me: { father: 'old', born: 1960 }, old: { died: limit } }), [
    null,
    null,
  ])
  assert.deepEqual(briefOf({ old: { born: limit, died: 1980 } }), [
    null,
    { year: 1980, isEstimate: false },
  ])
  assert.deepEqual(briefOf({ old: { died: limit } }), [null, { year: 2020, isEstimate: true }])
})

test('test_no_age_is_worked_out_from_a_limit_nor_goes_over_110_years', () => {
  const [parent, child] = smallTree({
    parent: { born: 1700, died: smallEvent('/+1780') },
    child: { born: 1811, died: 1922 },
  }).persons
  assert.equal(ageAtDeath(parent), null)
  assert.equal(ageAtDeath(child), null)
  assert.equal(parentAgeAtBirth(parent, child), null)
})
