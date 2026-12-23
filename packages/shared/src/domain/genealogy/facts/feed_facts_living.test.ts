import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smallEvent } from '../../../testing/small_event.ts'
import { smallTree } from '../../../testing/small_tree.ts'
import type { SmallTreePerson, SmallTreePlace } from '../../../testing/small_tree.ts'
import { buildTreeGraph } from '../tree_graph.ts'
import { feedFacts } from './feed_facts.ts'

const place = (id: string, lat: number, lng: number): SmallTreePlace => {
  return { id, name: id, lat, lng, countryCode: id }
}
const PLACES = [place('XA', 0, 0), place('XB', 5, 5), place('XY', 0, 180), place('XZ', 0, 170)]

const at = (birth: string, death: string | null, from: string, to: string) => ({
  born: smallEvent(birth, from),
  ...(death !== null && { died: smallEvent(death, to) }),
})
const ALIVE = { givenName: 'Alive', surname: 'Alive', titles: ['Alive'], occupations: ['Alive'] }
const living = (birth: string, death: string | null): SmallTreePerson => ({
  ...ALIVE,
  ...at(birth, death, 'XY', 'XZ'),
})
const gone = (birth: string, death: string): SmallTreePerson => at(birth, death, 'XA', 'XB')
/** Three deceased ancestors share these: fewer than the living who share theirs. */
const SHARED = { surname: 'Tarnablix', titles: ['Baron'], occupations: ['Lamp poet'] }

/** What is recorded about each living person would win a fact, or change its numbers. */
const LIVING: Record<string, SmallTreePerson> = {
  // The viewer's day. Same given name as the line of `a1`, which would grow to five.
  dad: { ...living('+1944-06-15', null), father: 'ff', mother: 'fm', givenName: 'Zorvan' },
  mum: { ...living('+1914-01-01', null), father: 'mf', mother: 'mm' },
  // Born when their father was 14 and their mother 80.
  ff: { ...living('+1864-01-01', null), father: 'a1', mother: 'b1', givenName: 'Zorvan' },
  // The earliest date, and the longest life.
  fm: living('+0900-01-01', '+1010-01-01'),
  // Had `mum` at 14 and at 80.
  mf: { ...living('+1900-01-01', null), father: 'c1', mother: 'd1' },
  mm: living('+1834-01-01', null),
}
/** Brothers and sisters of `ff`: with them that family would be the largest. */
const LIVING_SIBLINGS = Object.fromEntries(
  Array.from({ length: 12 }, (_, n) => [
    `living${n}`,
    { ...living('+1866-01-01', null), father: 'a1', mother: 'b1' },
  ])
)
const DECEASED: Record<string, SmallTreePerson> = {
  a1: {
    ...SHARED,
    ...gone('+1850-01-01', '+1900-01-01'),
    father: 'a2',
    mother: 'b2',
    givenName: 'Zorvan',
  },
  b1: { ...gone('+1784-01-01', '+1870-01-01'), father: 'a3' },
  a2: {
    ...SHARED,
    ...gone('+1820-01-01', '+1880-01-01'),
    father: 'a3',
    mother: 'b3',
    givenName: 'Zorvan',
  },
  b2: gone('+1822-06-15', '+1880-01-01'),
  a3: { ...SHARED, ...gone('+1750-01-01', '+1810-01-01'), father: 'a4', givenName: 'Zorvan' },
  b3: gone('+1790-01-01', '+1850-01-01'),
  a4: gone('+1720-01-01', '+1790-01-01'),
  c1: { ...gone('+1870-01-01', '+1940-01-01'), father: 'c2', mother: 'd2' },
  d1: gone('+1872-01-01', '+1940-01-01'),
  c2: gone('+1840-01-01', '+1900-01-01'),
  d2: at('+1842-01-01', null, 'XB', 'XB'),
  uncle1: { ...gone('+1868-01-01', '+1900-01-01'), father: 'c2', mother: 'd2' },
  uncle2: { ...gone('+1874-01-01', '+1900-01-01'), father: 'c2', mother: 'd2' },
}

const factsWith = (isLiving: boolean, others: Record<string, SmallTreePerson>) => {
  const described: Record<string, SmallTreePerson> = {
    me: { living: true, father: 'dad', mother: 'mum', born: smallEvent('+2000-06-15', 'XA') },
    ...DECEASED,
  }
  for (const [id, person] of Object.entries(others)) described[id] = { ...person, living: isLiving }
  return feedFacts(buildTreeGraph(smallTree(described, { places: PLACES })), 'me')
}
const onlyParents = (persons: Record<string, SmallTreePerson>) =>
  Object.fromEntries(
    Object.entries(persons).map(([id, { father, mother }]) => [
      id,
      { father, mother, givenName: '' },
    ])
  )

test('test_facts_do_not_depend_on_what_is_recorded_about_the_living', () => {
  const facts = factsWith(true, { ...LIVING, ...LIVING_SIBLINGS })

  assert.equal(facts.length, 19)
  // Neither on their data nor on how many brothers and sisters there are.
  assert.deepEqual(facts, factsWith(true, { ...onlyParents(LIVING), ...LIVING_SIBLINGS }))
  assert.deepEqual(facts, factsWith(true, LIVING))
})

test('test_the_same_records_change_every_fact_once_their_persons_are_deceased', () => {
  // Without this the test above could pass because its bait is not worth telling.
  const facts = factsWith(true, { ...LIVING, ...LIVING_SIBLINGS })
  const deceased = factsWith(false, { ...LIVING, ...LIVING_SIBLINGS })

  const unchanged = facts.filter((fact) => {
    const other = deceased.find(({ kind }) => kind === fact.kind)
    try {
      assert.deepEqual(other, fact)
      return true
    } catch {
      return false
    }
  })
  // These two count positions and paths, whoever fills them.
  assert.deepEqual(
    unchanged.map(({ kind }) => kind),
    ['ancestors_reached_by_several_paths', 'known_ancestors_by_generation']
  )
})
