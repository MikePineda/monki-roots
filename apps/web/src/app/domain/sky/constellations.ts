import { paternalSurname, type GrandparentBranch } from '@monkiroots/shared'
import { deceasedYear } from '../surnames/deceased_year'
import { ancestorKinship } from '../tree/ancestor_kinship'
import type { AnnotatedTree } from '../tree/annotated_tree'
import { pathGrandparent } from '../tree/path_grandparent'
import { NO_CONSTELLATION, type Constellation } from './constellation'
import type { SkyLayout } from './sky_layout'
import type { SpanningTree } from './spanning_tree'

/** Great-grandparents: the eight branches a family can still tell apart. */
const HEADS_GENERATION = 3

/** The constellation of each star, from 1 on; `NO_CONSTELLATION` for the nearest ones. */
export function constellationOfStars({ hangsFrom, generations }: SpanningTree): Uint8Array {
  const constellationOf = new Uint8Array(generations.length)
  let last = NO_CONSTELLATION
  for (let star = 1; star < generations.length; star++) {
    // Eight at most.
    if (generations[star] === HEADS_GENERATION) constellationOf[star] = ++last
    else constellationOf[star] = constellationOf[hangsFrom[star]]
  }
  return constellationOf
}

/** Every constellation, the father's side first: the first of them is number 1. */
export function constellations(
  { graph }: AnnotatedTree,
  { rows, hangsFrom, generations, severalPaths }: SpanningTree,
  { x, y }: Pick<SkyLayout, 'x' | 'y'>,
  constellationOf: Uint8Array,
  isHollow: Uint8Array
): Constellation[] {
  const found: Constellation[] = []
  const keys: (string | null)[] = []
  for (let star = 0; star < rows.length; star++) {
    if (constellationOf[star] === NO_CONSTELLATION) continue
    const person = graph.persons[rows[star]]
    if (generations[star] === HEADS_GENERATION) {
      const own = paternalSurname(graph, person.id)
      keys.push(own?.key ?? null)
      found.push({
        surname: own?.surname ?? null,
        isShared: false,
        ...headKinship(graph, rows, hangsFrom, star),
        ...{ stars: 0, nearest: HEADS_GENERATION, deepest: 0, oldest: null },
        ...{ legendary: 0, severalPaths: 0, x: 0, y: 0 },
      })
    }
    const own = found[constellationOf[star] - 1]
    own.stars++
    // Stars come by generation.
    own.deepest = generations[star]
    own.legendary += isHollow[star]
    own.severalPaths += severalPaths[star]
    own.x += x[star]
    own.y += y[star]
    const year = deceasedYear(person)
    if (year !== null && (own.oldest === null || year.year < own.oldest.year)) {
      own.oldest = { year: year.year, isEstimate: year.isEstimate }
    }
  }
  return found.map((one, at) => ({
    ...one,
    isShared: keys[at] !== null && keys.indexOf(keys[at]) !== keys.lastIndexOf(keys[at]),
    x: one.x / one.stars,
    y: one.y / one.stars,
  }))
}

/** By the link and not by the recorded gender, which can be missing: so no two heads are alike. */
function headKinship(
  graph: AnnotatedTree['graph'],
  rows: Int32Array,
  hangsFrom: Int32Array,
  head: number
): { kinship: Constellation['kinship']; branch: GrandparentBranch } {
  const grandparent = hangsFrom[head]
  const parent = hangsFrom[grandparent]
  const isFather = graph.fatherOf[rows[grandparent]] === rows[head]
  return {
    kinship: ancestorKinship(HEADS_GENERATION, isFather ? 'male' : 'female'),
    // A head always has a grandparent under it.
    branch: pathGrandparent(graph, [rows[0], rows[parent], rows[grandparent]])!.branch,
  }
}
