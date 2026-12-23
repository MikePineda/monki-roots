import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smallTree } from '../../testing/small_tree.ts'
import { syntheticTree } from '../../testing/synthetic_tree.ts'
import { redactLiving } from './living_redaction.ts'
import { encodeSnapshot } from './snapshot_codec.ts'
import type { LifeEvent, ParentLink, Place } from './tree_graph.ts'

const at = (year: number, placeId: string): LifeEvent => ({
  year,
  formal: `+${year}`,
  original: `in ${year}`,
  placeId,
})
const place = (id: string): Place => ({
  id,
  name: `Town ${id}`,
  standardName: `Town ${id}, Quarzelia`,
  lat: 1,
  lng: 2,
  countryCode: 'XA',
  precision: 'point',
  approximate: false,
})

const tree = smallTree(
  {
    me: {
      father: 'dad',
      mother: 'mum',
      living: true,
      born: at(1991, 'home'),
      died: at(1992, 'home'),
      gender: 'female',
      givenName: 'Zelpha',
      surname: 'Glimworth',
      sources: 4,
    },
    dad: { living: true, born: at(1961, 'home') },
    mum: { born: at(1962, 'old'), died: at(2003, 'old') },
    gramps: { born: at(1931, 'old') },
    gran: { born: at(1932, 'old') },
  },
  {
    couples: [
      { person1Id: 'dad', person2Id: 'mum', marriage: at(1985, 'chapel') },
      { person1Id: 'mum', person2Id: 'dad', marriage: at(1986, 'chapel') },
      { person1Id: 'gramps', person2Id: 'gran', marriage: at(1955, 'old') },
      { person1Id: 'gramps', person2Id: 'ghost', marriage: at(1956, 'old') },
    ],
    places: [place('home'), place('old'), place('chapel'), place('unused')],
  }
)
/** Everything the tree above must not say once redacted. */
const SECRETS = /1991|1992|1961|1985|1986|1956|home|chapel/

/** `me` is the only child with parents here, and is living. */
const withoutLineage = (links: ParentLink[]) =>
  links.map((link) => ({ ...link, lineage: 'unknown' }))

test('test_full_policy_leaves_the_tree_unchanged', () => {
  assert.deepEqual(redactLiving(tree, 'full'), tree)
})

test('test_name_only_redaction_removes_every_year_and_place_of_living_persons', () => {
  const redacted = redactLiving(tree, 'name_only')
  assert.doesNotMatch(JSON.stringify(redacted), SECRETS)
  assert.doesNotMatch(JSON.stringify(encodeSnapshot(redacted, 'now')), SECRETS)
})

test('test_hidden_redaction_removes_every_year_and_place_of_living_persons', () => {
  const redacted = redactLiving(tree, 'hidden')
  assert.doesNotMatch(JSON.stringify(redacted), SECRETS)
  assert.doesNotMatch(JSON.stringify(encodeSnapshot(redacted, 'now')), SECRETS)
})

test('test_name_only_keeps_names_gender_and_links_of_living_persons', () => {
  const redacted = redactLiving(tree, 'name_only')
  assert.deepEqual(redacted.persons[0], {
    id: 'me',
    givenName: 'Zelpha',
    surname: 'Glimworth',
    displayName: 'Zelpha Glimworth',
    gender: 'female',
    living: true,
    birth: null,
    death: null,
    sourceCount: null,
    titles: [],
    occupations: [],
    otherNames: [],
  })
  assert.deepEqual(redacted.parentLinks, withoutLineage(tree.parentLinks))
})

test('test_hidden_empties_the_names_and_keeps_id_gender_and_links', () => {
  const redacted = redactLiving(tree, 'hidden')
  assert.deepEqual(redacted.persons[0], {
    id: 'me',
    givenName: '',
    surname: '',
    displayName: '',
    gender: 'female',
    living: true,
    birth: null,
    death: null,
    sourceCount: null,
    titles: [],
    occupations: [],
    otherNames: [],
  })
  assert.deepEqual(redacted.parentLinks, withoutLineage(tree.parentLinks))
})

for (const policy of ['name_only', 'hidden'] as const) {
  test(`test_the_lineage_of_a_living_child_is_never_served (${policy})`, () => {
    const link = (childId: string, parentId: string): ParentLink => ({
      childId,
      parentId,
      role: 'father',
      lineage: 'adoptive',
      preferred: false,
    })
    const family = smallTree(
      { child: { living: true }, elder: { living: false }, dad: { living: true } },
      { links: [link('child', 'dad'), link('elder', 'dad'), link('ghost', 'dad')] }
    )

    const lineages = ({ parentLinks }: typeof family) => parentLinks.map(({ lineage }) => lineage)
    // A child who is not in the tree may be living.
    assert.deepEqual(lineages(redactLiving(family, policy)), ['unknown', 'adoptive', 'unknown'])
    assert.deepEqual(lineages(redactLiving(family, 'full')), ['adoptive', 'adoptive', 'adoptive'])
  })

  test(`test_${policy}_removes_a_marriage_when_either_partner_is_living`, () => {
    const marriages = redactLiving(tree, policy).couples.map(({ marriage }) => marriage)
    // The last partner is not in the tree, so nobody knows whether they live.
    assert.deepEqual(marriages, [null, null, at(1955, 'old'), null])
  })

  test(`test_${policy}_keeps_deceased_persons_as_they_are`, () => {
    assert.deepEqual(redactLiving(tree, policy).persons.slice(2), tree.persons.slice(2))
  })

  test(`test_${policy}_drops_places_that_no_remaining_event_names`, () => {
    assert.deepEqual(redactLiving(tree, policy).places, [place('old')])
  })

  test(`test_${policy}_leaves_no_event_of_a_living_person_in_a_large_tree`, () => {
    const large = syntheticTree({ personCount: 800, livingGenerations: 4 })
    const living = new Set(large.persons.filter((person) => person.living).map(({ id }) => id))
    assert.ok(living.size > 10)
    const redacted = redactLiving(large, policy)
    for (const person of redacted.persons) {
      if (living.has(person.id)) assert.deepEqual([person.birth, person.death], [null, null])
    }
    for (const { person1Id, person2Id, marriage } of redacted.couples) {
      if (living.has(person1Id) || living.has(person2Id)) assert.equal(marriage, null)
    }
  })
}

for (const policy of ['name_only', 'hidden'] as const) {
  test(`test_place_fields_never_outlive_a_redacted_place (${policy})`, () => {
    const born = (placeId: string) => at(1900, placeId)
    const family = smallTree(
      { me: { living: true, born: born('home') }, elder: { born: born('old') } },
      {
        places: [
          { ...place('home'), countryCode: 'XB', precision: 'region', approximate: true },
          place('old'),
        ],
      }
    )

    const { places, strings } = encodeSnapshot(redactLiving(family, policy), 'now')

    // One entry in every column, the ones added later included.
    for (const [column, values] of Object.entries(places)) assert.equal(values.length, 1, column)
    assert.deepEqual([places.precision, places.approximate], [[0], [0]])
    assert.ok(!strings.includes('XB'))
    assert.doesNotMatch(JSON.stringify([places, strings]), /home/)
  })
}

for (const policy of ['full', 'name_only', 'hidden'] as const) {
  test(`test_a_living_person_carries_no_titles_occupations_or_other_names (${policy})`, () => {
    const texts = (name: string) => ({
      titles: [`Duke ${name}`],
      occupations: [`Baker ${name}`],
      otherNames: [`Quimbo ${name}`],
    })
    const family = smallTree({
      me: { father: 'dad', living: true, ...texts('Alive') },
      dad: texts('Gone'),
    })

    const redacted = redactLiving(family, policy)

    const lists = redacted.persons.map((person) => [
      person.titles,
      person.occupations,
      person.otherNames,
    ])
    const told = (name: string) => Object.values(texts(name))
    assert.deepEqual(lists, [policy === 'full' ? told('Alive') : [[], [], []], told('Gone')])
    const wire = JSON.stringify(encodeSnapshot(redacted, 'now'))
    assert.equal(/Alive/.test(wire), policy === 'full')
    assert.match(wire, /Duke Gone/)
  })
}

test('test_redaction_does_not_change_the_original_tree', () => {
  const before = structuredClone(tree)
  redactLiving(tree, 'hidden')
  assert.deepEqual(tree, before)
})
