import type { LifeEvent, ParentLink, Person, TreeData } from './tree_graph.ts'

/**
 * What a tree tells about living persons. `full`: everything. `name_only`:
 * names, gender and links. `hidden`: gender and links; the names are empty so
 * that the UI can show its own placeholder. Only `full` says how a living child
 * descends from a parent: an adoption is personal data.
 */
export type LivingPolicy = 'full' | 'name_only' | 'hidden'

/**
 * A copy of the tree without what the policy hides. Marriages lose their event
 * when a partner is living, or is missing from the tree and may be. Places
 * that no remaining event names go too: they could tell where somebody lives.
 */
export function redactLiving(tree: TreeData, policy: LivingPolicy): TreeData {
  if (policy === 'full') return tree
  const deceased = new Set<string>()
  for (const person of tree.persons) if (!person.living) deceased.add(person.id)

  const persons = tree.persons.map((person) =>
    person.living ? redactPerson(person, policy) : person
  )
  const couples = tree.couples.map((couple) =>
    deceased.has(couple.person1Id) && deceased.has(couple.person2Id)
      ? couple
      : { ...couple, marriage: null }
  )

  // A child who is missing from the tree may be living.
  const parentLinks = tree.parentLinks.map((link): ParentLink =>
    deceased.has(link.childId) ? link : { ...link, lineage: 'unknown' }
  )

  const namedPlaces = new Set<string>()
  const keepPlace = (event: LifeEvent | null) => {
    if (event !== null && event.placeId !== null) namedPlaces.add(event.placeId)
  }
  for (const { birth, death } of persons) {
    keepPlace(birth)
    keepPlace(death)
  }
  for (const { marriage } of couples) keepPlace(marriage)

  return {
    ...tree,
    persons,
    parentLinks,
    couples,
    places: tree.places.filter(({ id }) => namedPlaces.has(id)),
  }
}

/** Built field by field, so a field added to `Person` later is not leaked by default. */
function redactPerson(person: Person, policy: Exclude<LivingPolicy, 'full'>): Person {
  const showName = policy === 'name_only'
  return {
    id: person.id,
    givenName: showName ? person.givenName : '',
    surname: showName ? person.surname : '',
    displayName: showName ? person.displayName : '',
    gender: person.gender,
    living: true,
    birth: null,
    death: null,
    sourceCount: null,
    titles: [],
    occupations: [],
    otherNames: [],
  }
}
