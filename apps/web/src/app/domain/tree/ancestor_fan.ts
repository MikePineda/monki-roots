import {
  ageAtDeath,
  ancestorBranches,
  NO_PERSON,
  personIndex,
  type GrandparentBranches,
  type TreeGraph,
} from '@monkiroots/shared'
import type { AnnotatedTree } from './annotated_tree'
import { OWN_GENERATIONS } from './own_ancestry'
import { kinshipView, type KinshipView } from './kinship_view'
import { personBrief, type PersonBrief } from './person_brief'
import { recordedYear } from './person_year'
import type { ViewerPerspective } from './viewer_perspective'

/** 8,191 positions: more would not be visible, and the count doubles each time. */
export const MAX_FAN_GENERATIONS = 12

/** What a fan says about a person, whatever it is coloured by. */
export interface FanPerson extends PersonBrief {
  givenName: string
  birthCountry: { code: string; approximate: boolean } | null
  ageAtDeath: { years: number; isEstimate: boolean } | null
  /** Known among the `OWN_ANCESTOR_PLACES` right above them, also outside the fan. */
  knownAncestors: number
  /** To the viewer, who may not be the centre. */
  kinship: KinshipView
}

/**
 * Every position of a fan chart, known or not. The arrays run in parallel and
 * entry `i` is Ahnentafel position `i + 1`: the centre, father, mother…
 */
export interface AncestorFan {
  generations: number
  position: Int32Array
  /** Row in `persons`, or -1 when nobody is known there. */
  person: Int32Array
  /** All the grandparents of the centre the person descends through, also outside this position. */
  branches: Uint8Array
  /** Only known years. */
  birthYear: (number | null)[]
  /** Country code of the place of birth. */
  country: (string | null)[]
  /** Each person once, however many positions they fill. */
  persons: FanPerson[]
}

export function ancestorFan(
  tree: AnnotatedTree,
  viewer: ViewerPerspective,
  centreId: string,
  generations: number
): AncestorFan {
  const { graph } = tree
  const centre = personIndex(graph, centreId)
  const depth = Math.min(MAX_FAN_GENERATIONS, Math.max(0, Math.trunc(generations) || 0))
  const size = 2 ** (depth + 1) - 1
  const branchesOf: ReadonlyMap<string, GrandparentBranches> = ancestorBranches(graph, centreId)
  const fan: AncestorFan = {
    generations: depth,
    position: Int32Array.from({ length: size }, (_, at) => at + 1),
    person: new Int32Array(size).fill(NO_PERSON),
    branches: new Uint8Array(size),
    birthYear: new Array<number | null>(size).fill(null),
    country: new Array<string | null>(size).fill(null),
    persons: [],
  }

  const graphRow = new Int32Array(size).fill(NO_PERSON)
  const fanRow = new Map<number, number>()
  graphRow[0] = centre
  for (let at = 0; at < size; at++) {
    const row = graphRow[at]
    if (row === NO_PERSON) continue
    const father = 2 * at + 1
    if (father < size) {
      graphRow[father] = graph.fatherOf[row]
      graphRow[father + 1] = graph.motherOf[row]
    }
    const person = graph.persons[row]
    if (!fanRow.has(row)) fanRow.set(row, fan.persons.push(fanPerson(tree, viewer, row)) - 1)
    fan.person[at] = fanRow.get(row) ?? NO_PERSON
    fan.branches[at] = branchesOf.get(person.id) ?? 0
    fan.birthYear[at] = recordedYear(person.birth)
    const placeId = person.birth?.placeId ?? null
    if (placeId !== null) fan.country[at] = graph.placesById.get(placeId)?.countryCode ?? null
  }
  return fan
}

function fanPerson(tree: AnnotatedTree, viewer: ViewerPerspective, row: number): FanPerson {
  const { graph } = tree
  const person = graph.persons[row]
  const brief = personBrief(tree, row)
  const place = graph.placesById.get(person.birth?.placeId ?? '')
  const code = place?.countryCode ?? null
  const years = person.living ? null : ageAtDeath(person)
  return {
    ...brief,
    givenName: person.givenName,
    birthCountry: code === null ? null : { code, approximate: place?.approximate ?? false },
    ageAtDeath: years === null ? null : { years, isEstimate: isAbout(brief) },
    knownAncestors: knownAbove(graph, row, OWN_GENERATIONS),
    kinship: kinshipView(graph, viewer, row),
  }
}

/** An age is only as good as the worse of its two years. */
function isAbout({ birth, death }: PersonBrief): boolean {
  return (birth?.isEstimate ?? false) || (death?.isEstimate ?? false)
}

/** Known places above a person, at most `generations` up: the depth is small and fixed. */
function knownAbove(graph: TreeGraph, row: number, generations: number): number {
  if (generations === 0) return 0
  return [graph.fatherOf[row], graph.motherOf[row]]
    .filter((parent) => parent !== NO_PERSON)
    .reduce((known, parent) => known + 1 + knownAbove(graph, parent, generations - 1), 0)
}
