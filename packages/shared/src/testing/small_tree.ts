import type {
  Couple,
  Gender,
  LifeEvent,
  ParentLink,
  Person,
  Place,
  TreeData,
} from '../domain/genealogy/tree_graph.ts'

/** What a test says about one person; everything else gets a neutral default. */
export interface SmallTreePerson {
  father?: string
  mother?: string
  gender?: Gender
  /** Years, or a whole event when the test needs a place or a text. */
  born?: number | LifeEvent
  died?: number | LifeEvent
  living?: boolean
  sources?: number | null
  givenName?: string
  surname?: string
  titles?: string[]
  occupations?: string[]
  otherNames?: string[]
}

/** How well the place is known may be left out: a point with coordinates, else unknown. */
export type SmallTreePlace = Omit<Place, LaterPlaceField> & Partial<Pick<Place, LaterPlaceField>>
type LaterPlaceField = 'standardName' | 'precision' | 'approximate'

/**
 * Builds a tree by hand for a test. The first person is the root. A parent who
 * is not described is added without data. Without a gender, a parent has the one of
 * their role, and none when they are a father and a mother.
 */
export function smallTree(
  described: Record<string, SmallTreePerson>,
  extra: { links?: ParentLink[]; couples?: Couple[]; places?: SmallTreePlace[] } = {}
): TreeData {
  const parentLinks: ParentLink[] = []
  const genders = new Map<string, Gender>()
  for (const [childId, { father, mother }] of Object.entries(described)) {
    for (const [role, parentId] of [
      ['father', father],
      ['mother', mother],
    ] as const) {
      if (parentId === undefined) continue
      parentLinks.push({ childId, parentId, role, lineage: 'biological', preferred: true })
      const gender = role === 'father' ? 'male' : 'female'
      genders.set(parentId, (genders.get(parentId) ?? gender) === gender ? gender : 'unknown')
    }
  }

  const ids = new Set([...Object.keys(described), ...genders.keys()])
  const persons = Array.from(ids, (id): Person => {
    const person = described[id] ?? {}
    const givenName = person.givenName ?? id
    const surname = person.surname ?? ''
    return {
      id,
      givenName,
      surname,
      displayName: `${givenName} ${surname}`.trim(),
      gender: person.gender ?? genders.get(id) ?? 'unknown',
      living: person.living ?? false,
      birth: lifeEvent(person.born),
      death: lifeEvent(person.died),
      sourceCount: person.sources ?? null,
      titles: person.titles ?? [],
      occupations: person.occupations ?? [],
      otherNames: person.otherNames ?? [],
    }
  })
  return {
    name: 'Small tree',
    rootPersonId: persons[0]?.id ?? '',
    persons,
    parentLinks: [...parentLinks, ...(extra.links ?? [])],
    couples: extra.couples ?? [],
    places: (extra.places ?? []).map((place) => ({
      standardName: null,
      precision: place.lat === null ? 'unknown' : 'point',
      approximate: false,
      ...place,
    })),
  }
}

function lifeEvent(value: number | LifeEvent | undefined): LifeEvent | null {
  if (value === undefined) return null
  if (typeof value !== 'number') return value
  return { year: value, formal: null, original: String(value), placeId: null }
}
