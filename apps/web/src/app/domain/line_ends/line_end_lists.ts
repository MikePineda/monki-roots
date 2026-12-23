import {
  ancestorAtAhnentafel,
  datedYear,
  GRANDPARENT_BRANCH,
  GRANDPARENT_BRANCH_NAMES,
  kinshipLabel,
  lineEnds,
  personIndex,
  type EstimatedYear,
  type EventCountry,
  type GrandparentBranch,
  type HalfOpenLine,
  type KinshipLocale,
  type LineEnd,
  type LineEnds,
} from '@monkiroots/shared'
import type { AnnotatedTree } from '../tree/annotated_tree'
import { personRef, type PersonRef } from '../tree/person_ref'
import { LINE_ENDS_PAGE } from './line_ends_address'
import { knownGenerations, type KnownGeneration } from './known_generations'

/** `ends`: neither parent is recorded. `halfOpen`: only one is. */
export const LINE_END_LISTS = ['ends', 'halfOpen'] as const
export type LineEndList = (typeof LINE_END_LISTS)[number]

/** How far to trust a person; `uncounted` when nobody counted their sources. */
export type LineEndTrust = 'documented' | 'unsourced' | 'uncounted' | 'legendary'

/** An ancestor where a line stops, ready to be listed. */
export interface LineEndView extends PersonRef {
  /** The nearest one, 1 for a parent. */
  generation: number
  /** By that generation: "8.º abuelo". */
  kinship: Record<KinshipLocale, string>
  /** An estimate when somebody wrote "about", or when it comes from the family. */
  year: EstimatedYear | null
  country: EventCountry | null
  trust: LineEndTrust
  /** The grandparent they are reached through, when there is only one. */
  branch: GrandparentBranch | null
  /** The parent nobody recorded; `null` when both are missing. */
  missing: 'father' | 'mother' | null
}

/** What one grandparent leads to. */
export interface LineEndBranch {
  branch: GrandparentBranch
  /** `false` when nobody recorded who that grandparent is. */
  known: boolean
  /** Empty when the server hides the names of living persons. */
  givenName: string
  name: string
  ends: number
  halfOpen: number
  /** Generation of the nearest end. */
  nearestGeneration: number | null
}

export interface LineEndsSummary {
  ends: number
  halfOpen: number
  /** All four, in their usual order. */
  grandparents: LineEndBranch[]
  generations: KnownGeneration[]
}

export interface LineEndsPage {
  rows: LineEndView[]
  /** Persons in the whole list. */
  total: number
}

/** Where the lines of one viewer stop: worked out once, then read page by page. */
export class LineEndLists {
  readonly #lines: LineEnds

  /** Throws `UnknownPersonError`. */
  constructor(
    readonly tree: AnnotatedTree,
    readonly viewerId: string
  ) {
    this.#lines = lineEnds(tree.graph, viewerId, tree.legendCutoffYear)
  }

  summary(): LineEndsSummary {
    const { graph } = this.tree
    const { ends, halfOpen, byBranch } = this.#lines
    return {
      ends: ends.length,
      halfOpen: halfOpen.length,
      grandparents: GRANDPARENT_BRANCH_NAMES.map((branch, at) => {
        // The grandparents are the places 4 to 7 of the pedigree.
        const id = ancestorAtAhnentafel(graph, this.viewerId, BigInt(4 + at))
        const person = id === null ? null : graph.persons[personIndex(graph, id)]
        return {
          branch,
          known: person !== null,
          givenName: person?.givenName.trim() ?? '',
          name: person?.displayName.trim() ?? '',
          ...byBranch[branch],
          nearestGeneration: ends.find((end) => leadsThrough(end, branch))?.generation ?? null,
        }
      }),
      generations: knownGenerations(graph, this.viewerId),
    }
  }

  /** `page` counts from 0; one past the end is empty. */
  page(list: LineEndList, branch: GrandparentBranch | null, page: number): LineEndsPage {
    const all: readonly (LineEnd | HalfOpenLine)[] = this.#lines[list]
    const chosen = branch === null ? all : all.filter((end) => leadsThrough(end, branch))
    const start = page * LINE_ENDS_PAGE
    return {
      rows: chosen.slice(start, start + LINE_ENDS_PAGE).map((end) => this.#view(end)),
      total: chosen.length,
    }
  }

  #view(end: LineEnd | HalfOpenLine): LineEndView {
    const { graph } = this.tree
    const person = graph.persons[personIndex(graph, end.person)]
    const { generation, country, reliability } = end
    // The label uses neither the side nor the branches.
    const kinship = {
      ...({ kind: 'ancestor', generations: generation } as const),
      ...({ side: 'both', grandparentBranches: 0 } as const),
    }
    return {
      ...personRef(person),
      generation,
      kinship: {
        es: kinshipLabel(kinship, person.gender, 'es'),
        en: kinshipLabel(kinship, person.gender, 'en'),
      },
      // The core takes a recorded "about 1650" for exact.
      year: datedYear(person) ?? end.year,
      country,
      trust: reliability === 'unsourced' && person.sourceCount === null ? 'uncounted' : reliability,
      branch:
        GRANDPARENT_BRANCH_NAMES.find((one) => GRANDPARENT_BRANCH[one] === end.branch) ?? null,
      missing: 'missing' in end ? end.missing : null,
    }
  }
}

function leadsThrough(end: LineEnd, branch: GrandparentBranch): boolean {
  return (end.branch & GRANDPARENT_BRANCH[branch]) !== 0
}
