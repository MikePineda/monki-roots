import { NO_PERSON, type TreeGraph } from '@monkiroots/shared'
import { NO_STAR, type SpanningTree } from '../sky/spanning_tree'
import type { Birthplace, BirthPoint } from './birth_point'

/** More lines than this hide the map: the largest are drawn. */
export const MOST_ROUTES = 24

/** The ancestors of a step born in one place. */
export interface JourneyPlace extends BirthPoint {
  count: number
}

/** Children born in another country than a parent of this step, from place to place. */
export interface JourneyRoute {
  /** Where the parent was born. */
  from: BirthPoint
  to: BirthPoint
  count: number
}

/** Children born in another country than a parent of this step, from country to country. */
export interface CountryMove {
  from: string
  to: string
  count: number
}

/** What the map of a step draws. */
export interface JourneyStep {
  generation: number
  /** Most ancestors first. */
  dots: JourneyPlace[]
  /** Of the step before, nearer to the viewer. */
  before: JourneyPlace[]
  /** Most repeated first, `MOST_ROUTES` at most. */
  routes: JourneyRoute[]
  /** Most repeated first, all of them: also those without a point, which no line can show. */
  moves: CountryMove[]
  /** Pairs of a parent of this step and their child, born in two countries. All of them. */
  crossings: number
  /** Those whose country is known but not the point. */
  withoutPoint: number
}

export function journeyStep(
  graph: TreeGraph,
  { rows, generations, starOf }: SpanningTree,
  birthplaces: readonly Birthplace[],
  members: Uint8Array,
  generation: number
): JourneyStep {
  const starsAt = (step: number) => {
    const from = generations.indexOf(step)
    if (step < 0 || from < 0) return []
    const end = generations.indexOf(step + 1)
    return [...rows.subarray(from, end < 0 ? rows.length : end).keys()]
      .map((at) => from + at)
      .filter((star) => members[star] === 1)
  }
  const pointOf = (star: number) => birthplaces[star].point
  const countryOf = (star: number) => birthplaces[star].countryCode
  const [here, nearer] = [starsAt(generation), starsAt(generation - 1)]

  const routes = new Map<string, JourneyRoute>()
  const moves = new Map<string, CountryMove>()
  let crossings = 0
  for (const child of nearer) {
    for (const parentRow of [graph.fatherOf[rows[child]], graph.motherOf[rows[child]]]) {
      const parent = parentRow === NO_PERSON ? NO_STAR : starOf[parentRow]
      if (parent === NO_STAR || generations[parent] !== generation) continue
      const [parents, childs] = [countryOf(parent), countryOf(child)]
      if (members[parent] === 0 || !parents || !childs || parents === childs) continue
      crossings++
      const move = moves.get(`${parents} ${childs}`) ?? { from: parents, to: childs, count: 0 }
      move.count++
      moves.set(`${parents} ${childs}`, move)
      const [from, to] = [pointOf(parent), pointOf(child)]
      if (from === null || to === null) continue
      const key = `${keyOf(from)} ${keyOf(to)}`
      const route = routes.get(key) ?? { from, to, count: 0 }
      route.count++
      routes.set(key, route)
    }
  }
  const places = placesOf(here.map(pointOf))
  const located = here.filter((star) => countryOf(star) !== null).length
  return {
    generation,
    dots: places,
    before: placesOf(nearer.map(pointOf)),
    routes: mostFirst(routes).slice(0, MOST_ROUTES),
    moves: mostFirst(moves),
    crossings,
    withoutPoint: located - places.reduce((sum, { count }) => sum + count, 0),
  }
}

function placesOf(points: readonly (BirthPoint | null)[]): JourneyPlace[] {
  const places = new Map<string, JourneyPlace>()
  for (const point of points) {
    if (point === null) continue
    const place = places.get(keyOf(point)) ?? { ...point, count: 0 }
    place.count++
    places.set(keyOf(point), place)
  }
  return mostFirst(places)
}

/** Two places of the tree with the same coordinates are one dot. */
function keyOf({ countryCode, lat, lng }: BirthPoint): string {
  return `${countryCode} ${lat} ${lng}`
}

function mostFirst<T extends { count: number }>(counted: ReadonlyMap<string, T>): T[] {
  return [...counted]
    .sort(([a, one], [b, other]) => other.count - one.count || (a < b ? -1 : 1))
    .map(([, value]) => value)
}
