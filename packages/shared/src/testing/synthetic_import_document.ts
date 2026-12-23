import { ancestorGenerations } from '../domain/genealogy/generations.ts'
import { buildTreeGraph } from '../domain/genealogy/tree_graph.ts'
import type {
  LifeEvent,
  ParentLink,
  Person,
  Place,
  TreeData,
} from '../domain/genealogy/tree_graph.ts'
import type {
  ImportFact,
  ImportParents,
  ImportPerson,
  ImportSource,
  TreeImportDocument,
} from '../tree_import_document.ts'

export interface SyntheticImportOptions {
  /** Default a fixed date, so the document is deterministic. */
  exportedAt?: string
  /** False for an export with only persons and preferred parents. Default true. */
  detailsPass?: boolean
  /** Whether each person lists as many sources as `sourceCount` says. Default false. */
  sources?: boolean
}

const GEDCOMX = 'http://gedcomx.org/'
/** Types of its own, from another vocabulary: only their last segment counts. */
const OTHER_VOCABULARY = 'http://example.com/v1/'
const GENDER_TYPES = { male: 'Male', female: 'Female', unknown: 'Unknown' }

/** The same tree as the export document the API imports. */
export function syntheticImportDocument(
  tree: TreeData,
  options: SyntheticImportOptions = {}
): TreeImportDocument {
  const { exportedAt = '2001-01-01T00:00:00.000Z', detailsPass = true, sources = false } = options
  const placesById = new Map(tree.places.map((place) => [place.id, place]))
  const preferred = parentSets(tree.parentLinks.filter((link) => link.preferred))
  const alternates = parentSets(tree.parentLinks.filter((link) => !link.preferred))
  const generations = ancestorGenerations(buildTreeGraph(tree), tree.rootPersonId)
  let deepestGeneration = 0
  for (const { max } of generations.values()) deepestGeneration = Math.max(deepestGeneration, max)

  return {
    format: 'gedcomx-fs-export',
    version: 1,
    exportedAt,
    rootPersonId: tree.rootPersonId,
    complete: true,
    persons: tree.persons.map((person) => ({
      ...importPerson(person, placesById, detailsPass),
      ...(sources && person.sourceCount !== null && { sources: importSources(person) }),
    })),
    preferredParents: preferred,
    ...(detailsPass && {
      childAndParentsRelationships: [...preferred, ...alternates].map((parents, index) => ({
        id: `R${index + 1}`,
        ...parents,
      })),
      relationships: tree.couples.map(({ person1Id, person2Id, marriage }, index) => ({
        id: `C${index + 1}`,
        type: `${GEDCOMX}Couple`,
        person1: { resourceId: person1Id },
        person2: { resourceId: person2Id },
        facts: importFacts('Marriage', marriage, placesById),
      })),
      places: tree.places.map(importPlace),
    }),
    meta: {
      ancestorCount: generations.size - 1,
      personCount: tree.persons.length,
      deepestGeneration,
      detailsPass,
      skipped: [],
      queuedLeft: 0,
    },
  }
}

function importPerson(
  person: Person,
  placesById: ReadonlyMap<string, Place>,
  detailsPass: boolean
): ImportPerson {
  const { birth, death } = person
  const parts = [
    { type: `${GEDCOMX}Given`, value: person.givenName },
    { type: `${GEDCOMX}Surname`, value: person.surname },
  ]
  const lastYear = person.living ? 'Living' : (death?.year ?? '')
  return {
    id: person.id,
    living: person.living,
    gender: { type: `${GEDCOMX}${GENDER_TYPES[person.gender]}` },
    names: [
      { nameForms: [{ fullText: person.displayName, ...(detailsPass && { parts }) }] },
      ...(detailsPass ? (person.otherNames ?? []) : []).map((fullText) => ({
        type: `${GEDCOMX}AlsoKnownAs`,
        nameForms: [{ fullText }],
      })),
    ],
    ...(detailsPass && {
      facts: [
        ...importFacts('Birth', birth, placesById),
        ...importFacts('Death', death, placesById),
        ...textFacts(`${OTHER_VOCABULARY}TitleOfNobility`, person.titles),
        ...textFacts(`${GEDCOMX}Occupation`, person.occupations),
      ],
    }),
    display: { name: person.displayName, lifespan: `${birth?.year ?? ''}-${lastYear}` },
  }
}

function importSources({ id, sourceCount }: Person): ImportSource[] {
  return Array.from({ length: sourceCount ?? 0 }, (_, at) => ({
    id: `${id}-source-${at + 1}`,
  }))
}

function textFacts(type: string, values: readonly string[] = []): ImportFact[] {
  return values.map((value) => ({ type, value }))
}

function importFacts(
  type: string,
  event: LifeEvent | null,
  placesById: ReadonlyMap<string, Place>
): ImportFact[] {
  if (event === null) return []
  const { formal, original, placeId } = event
  const fact: ImportFact = { type: `${GEDCOMX}${type}` }
  if (formal !== null || original !== null) {
    fact.date = { ...(original !== null && { original }), ...(formal !== null && { formal }) }
  }
  if (placeId !== null) {
    const { name, standardName = null } = placesById.get(placeId) ?? {}
    fact.place = {
      ...(name !== undefined && { original: name }),
      ...(standardName !== null && { normalized: [{ value: standardName }] }),
      description: `#${placeId}`,
    }
  }
  return [fact]
}

/** The import ignores a standardised text next to a listed name, so such a place is listed without one. */
function importPlace({ id, name, standardName, lat, lng }: Place) {
  return {
    id,
    ...(lat !== null && { latitude: lat }),
    ...(lng !== null && { longitude: lng }),
    names: standardName === null ? [{ value: name }] : [],
  }
}

/** One record per child: `parent1` the father, `parent2` the mother. */
function parentSets(links: readonly ParentLink[]): ImportParents[] {
  const sets = new Map<string, ImportParents>()
  for (const { childId, parentId, role } of links) {
    const parents = sets.get(childId) ?? { child: { resourceId: childId } }
    sets.set(childId, parents)
    const isFirst = role === 'father' || (role === 'unknown' && parents.parent1 === undefined)
    parents[isFirst ? 'parent1' : 'parent2'] = { resourceId: parentId }
  }
  return [...sets.values()]
}
