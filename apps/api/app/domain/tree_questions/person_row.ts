import {
  ancestorKinship,
  eventCountry,
  kinshipView,
  personBrief,
  personAddress,
} from '@monkiroots/shared'
import type {
  EstimatedYear,
  KinshipLocale,
  LifeEvent,
  Reliability,
  WrittenPlace,
} from '@monkiroots/shared'
import type { ExploredTree, Viewpoint } from '#domain/tree_questions/explored_tree'

export interface YearRow {
  /** Signed: -44 is 44 BCE. */
  year: number
  /** Whoever wrote it said "about". */
  about: boolean
}

export interface PlaceRow {
  name: string
  /** Country of today, ISO 3166-1 alpha-2. */
  country: string | null
  /** The country is only the most likely one. */
  approximate: boolean
  /** Nobody can believe it: only what was written is left. */
  doubtful: boolean
  /** Whoever keeps the tree gave the country, which is not the one that was written. */
  corrected?: true
}

/** A person as every tool returns them. */
export interface PersonRow {
  id: string
  /** `null` when the tree hides it. */
  name: string | null
  living: boolean
  gender: 'male' | 'female' | 'unknown'
  born: YearRow | null
  died: YearRow | null
  /** Worked out from the family, only for the deceased without a year of their own. */
  estimated_year: number | null
  birthplace: PlaceRow | null
  reliability: Reliability
  generation?: number
  relation?: Record<KinshipLocale, string>
  /** Address of the person in the app, without its host. */
  path: string
}

/** Writes the persons of one tree, whose slug is in their addresses. */
export class PersonRows {
  readonly explored: ExploredTree
  readonly #slug: string

  constructor(explored: ExploredTree, slug: string) {
    this.explored = explored
    this.#slug = slug
  }

  plain(row: number): PersonRow {
    const { annotated, graph } = this.explored
    const { id, name, living, gender, birth, death, year, birthPlace, reliability } = personBrief(
      annotated,
      row
    )
    const isOnlyEstimated = birth === null && death === null && year !== null
    return {
      ...{ id, name: name === '' ? null : name, living, gender },
      born: yearRow(birth),
      died: yearRow(death),
      estimated_year: isOnlyEstimated ? year.year : null,
      birthplace: this.place(graph.persons[row].birth, birthPlace),
      reliability,
      path: personAddress(this.#slug, id),
    }
  }

  /** With what they are to the viewer, and the generation when there is one to tell. */
  related(row: number, { perspective }: Viewpoint, generation?: number): PersonRow {
    return {
      ...this.plain(row),
      ...(generation !== undefined && { generation }),
      relation: kinshipView(this.explored.graph, perspective, row).label,
    }
  }

  /** As a step of a line, where the way decides the relation and not the shortest one. */
  step(row: number, generation: number): PersonRow {
    const { gender } = this.explored.graph.persons[row]
    return { ...this.plain(row), generation, relation: ancestorKinship(generation, gender) }
  }

  place(event: LifeEvent | null, written: WrittenPlace | null): PlaceRow | null {
    if (written === null) return null
    const country = eventCountry(this.explored.graph, event)
    return {
      name: written.name,
      country: country?.countryCode ?? null,
      approximate: country?.approximate ?? false,
      ...placeMarks(written),
    }
  }
}

/** How far a place can be taken as it was written, as the app tells its reader. */
export function placeMarks({ doubtful, locatedIn }: WrittenPlace) {
  // Rare, and a long line has hundreds of places: said only when it is so.
  return { doubtful, ...(locatedIn !== undefined && { corrected: true as const }) }
}

export function yearRow(dated: EstimatedYear | null): YearRow | null {
  return dated && { year: dated.year, about: dated.isEstimate }
}
