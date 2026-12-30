import { NO_PERSON, paternalSurname } from '@monkiroots/shared'
import { deceasedYear } from '../surnames/deceased_year'
import { ancestorKinship } from '../tree/ancestor_kinship'
import type { AnnotatedTree } from '../tree/annotated_tree'
import { pathGrandparent } from '../tree/path_grandparent'
import { NO_CONSTELLATION, type Constellation } from './constellation'
import type { SkyLayout } from './sky_layout'
import type { SpanningTree } from './spanning_tree'

/** Great-grandparents: the eight branches a family can still tell apart. */
const HEADS_GENERATION = 3
/** A few long lines go on beyond the rest, and a name can be among them. */
const NEARLY_ALL = 0.95
/** From those stars to the middle of the name, and the farthest a name can be: inside the rim. */
const NAME_GAP = 0.12
const FARTHEST_NAME = 0.86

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
  stars: SpanningTree,
  { x, y, angle }: Pick<SkyLayout, 'x' | 'y' | 'angle'>,
  constellationOf: Uint8Array,
  isHollow: Uint8Array
): Constellation[] {
  const { rows, generations, severalPaths } = stars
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
        ...headKinship(graph, stars, star),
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
    const year = deceasedYear(graph, person)
    if (year !== null && (own.oldest === null || year.year < own.oldest.year)) {
      own.oldest = { year: year.year, isEstimate: year.isEstimate }
    }
  }
  const seen = found.map(() => 0)
  for (let star = 0; star < rows.length; star++) {
    const at = constellationOf[star] - 1
    if (at < 0 || ++seen[at] !== Math.ceil(found[at].stars * NEARLY_ALL)) continue
    const edge = Math.hypot(x[star], y[star])
    // Stars that reach the rim leave the room on their other side.
    const radius = edge + NAME_GAP > FARTHEST_NAME ? edge - NAME_GAP : edge + NAME_GAP
    const middle = angle[constellationOf.indexOf(at + 1)]
    found[at].x = -Math.sin(middle) * radius
    found[at].y = -Math.cos(middle) * radius
  }
  return found.map((one, at) => ({
    ...one,
    isShared: keys[at] !== null && keys.indexOf(keys[at]) !== keys.lastIndexOf(keys[at]),
  }))
}

/** By the gender, and by the link where it is missing. */
function headKinship(
  graph: AnnotatedTree['graph'],
  stars: SpanningTree,
  head: number
): Pick<Constellation, 'kinship' | 'branch' | 'grandparentGender'> {
  const path = nearestOnPath(stars, head)
  const { gender } = graph.persons[stars.rows[head]]
  const place = graph.fatherOf[path[2]] === stars.rows[head] ? 'male' : 'female'
  // A head always has a grandparent under it, with a star or without one.
  const grandparent = pathGrandparent(graph, path)!
  return {
    kinship: ancestorKinship(HEADS_GENERATION, gender === 'unknown' ? place : gender),
    branch: grandparent.branch,
    grandparentGender: grandparent.gender,
  }
}

/**
 * Graph positions of the viewer, the parent and the grandparent that a star is above, if
 * it is that far: the way the walk came, also through whoever has no star.
 */
export function nearestOnPath({ rows, foundFrom }: SpanningTree, star: number): number[] {
  const path: number[] = []
  for (let row = rows[star]; row !== NO_PERSON; row = foundFrom[row]) path.unshift(row)
  return path.slice(0, 3)
}
