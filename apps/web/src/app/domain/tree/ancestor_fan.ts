import {
  ancestorBranches,
  NO_PERSON,
  personIndex,
  type GrandparentBranches,
  type TreeGraph,
} from '@monkiroots/shared'
import { personRef, type PersonRef } from './person_ref'

/** 8,191 positions: more would not be visible, and the count doubles each time. */
export const MAX_FAN_GENERATIONS = 12

/**
 * Every position of a fan chart, known or not. The arrays run in parallel and
 * entry `i` is Ahnentafel position `i + 1`: the viewer, father, mother…
 */
export interface AncestorFan {
  generations: number
  position: Int32Array
  /** Row in `persons`, or -1 when nobody is known there. */
  person: Int32Array
  /** All the grandparents the person descends through, also outside this position. */
  branches: Uint8Array
  /** Only known years. */
  birthYear: (number | null)[]
  /** Country code of the place of birth. */
  country: (string | null)[]
  /** Each person once, however many positions they fill. */
  persons: PersonRef[]
}

export function ancestorFan(graph: TreeGraph, viewerId: string, generations: number): AncestorFan {
  const viewer = personIndex(graph, viewerId)
  const depth = Math.min(MAX_FAN_GENERATIONS, Math.max(0, Math.trunc(generations) || 0))
  const size = 2 ** (depth + 1) - 1
  const branchesOf: ReadonlyMap<string, GrandparentBranches> = ancestorBranches(graph, viewerId)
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
  graphRow[0] = viewer
  for (let at = 0; at < size; at++) {
    const row = graphRow[at]
    if (row === NO_PERSON) continue
    const father = 2 * at + 1
    if (father < size) {
      graphRow[father] = graph.fatherOf[row]
      graphRow[father + 1] = graph.motherOf[row]
    }
    const person = graph.persons[row]
    if (!fanRow.has(row)) fanRow.set(row, fan.persons.push(personRef(person)) - 1)
    fan.person[at] = fanRow.get(row) ?? NO_PERSON
    fan.branches[at] = branchesOf.get(person.id) ?? 0
    fan.birthYear[at] = person.birth?.year ?? null
    const placeId = person.birth?.placeId ?? null
    if (placeId !== null) fan.country[at] = graph.placesById.get(placeId)?.countryCode ?? null
  }
  return fan
}
