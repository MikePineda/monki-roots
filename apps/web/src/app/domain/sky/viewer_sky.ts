import type { GrandparentBranch } from '@monkiroots/shared'
import { surnamePerson, type SurnamePerson } from '../surnames/surname_person'
import type { AnnotatedTree } from '../tree/annotated_tree'
import { pathGrandparent } from '../tree/path_grandparent'
import { relatedPerson, type RelatedPerson } from '../tree/related_person'
import { ViewerPerspective } from '../tree/viewer_perspective'
import type { Constellation } from './constellation'
import { constellationOfStars, constellations, nearestOnPath } from './constellations'
import { skyLayout } from './sky_layout'
import { SKY_PAGE } from './sky_page_size'
import { skyRadii } from './sky_scale'
import { NO_STAR, spanningTree, type SpanningTree } from './spanning_tree'
import { starMagnitude } from './star_magnitude'

/**
 * Every known ancestor on one chart. The arrays run in parallel, and an entry is a star:
 * the viewer first, who is the pole, and then by generation. Nothing in them names anybody.
 */
export interface SkyChart {
  /** In a circle of radius 1 around the pole, `y` downwards. */
  x: Float32Array
  y: Float32Array
  /** The star its line goes to; `NO_STAR` for the pole. */
  hangsFrom: Int32Array
  /** From 1, the brightest, to 5. */
  magnitudes: Uint8Array
  /** From 1 on, in the order of `constellations`; 0 for the nearest stars. */
  constellationOf: Uint8Array
  /** 1 for a legendary person, who is drawn hollow. */
  isHollow: Uint8Array
  /** 1 for a person reached by more than one path. */
  isDouble: Uint8Array
  /** How far from the pole each generation is; the first one is the pole. */
  radii: Float64Array
  constellations: Constellation[]
  /** Radians from the top, to the left: where one constellation ends and the next one starts. */
  boundaries: number[]
  /** Stars without the pole. */
  ancestors: number
  /** By the shortest path to each ancestor. */
  deepest: number
  legendary: number
  severalPaths: number
}

/** Who a star is. */
export interface StarView {
  person: RelatedPerson
  generation: number
  /** The grandparent the chart hangs it from; `null` for the viewer and the parents. */
  branch: GrandparentBranch | null
  severalPaths: boolean
  /** The stars next to it, or `NO_STAR`. A parent can hang from another child. */
  child: number
  father: number
  mother: number
  /** Their parents, their children and who they had them with, as far as they are stars. */
  near: { id: string; star: number }[]
}

/** Somebody in the list of a constellation. */
export interface SkyPerson extends SurnamePerson {
  severalPaths: boolean
}

export interface SkyPersonsPage {
  /** Persons in the whole list, from the generation that was asked for. */
  total: number
  rows: SkyPerson[]
}

/** The sky of one viewer: laid out once, then asked star by star and page by page. */
export class ViewerSky {
  readonly #viewer: ViewerPerspective
  readonly #stars: SpanningTree
  readonly #chart: SkyChart

  /** Throws `UnknownPersonError`. */
  constructor(
    readonly tree: AnnotatedTree,
    readonly viewerId: string
  ) {
    const { graph, reliability } = tree
    this.#viewer = new ViewerPerspective(graph, viewerId)
    this.#stars = spanningTree(graph, viewerId)
    const { rows, hangsFrom, generations, severalPaths } = this.#stars
    const { x, y, angle, room } = skyLayout(this.#stars)
    const isHollow = Uint8Array.from(rows, (row) => {
      const { id, living } = graph.persons[row]
      return !living && reliability.get(id) === 'legendary' ? 1 : 0
    })
    const constellationOf = constellationOfStars(this.#stars)
    const found = constellations(tree, this.#stars, { x, y, angle }, constellationOf, isHollow)
    const heads = found.map((_, at) => constellationOf.indexOf(at + 1))
    const deepest = generations[generations.length - 1]
    this.#chart = {
      ...{ x, y, hangsFrom, constellationOf, isHollow, isDouble: severalPaths },
      magnitudes: Uint8Array.from(generations, starMagnitude),
      radii: skyRadii(deepest),
      constellations: found,
      boundaries: heads.slice(1).map((head, at) => {
        const before = heads[at]
        const [end, start] = [angle[before] + room[before] / 2, angle[head] - room[head] / 2]
        return (end + start) / 2
      }),
      ancestors: rows.length - 1,
      deepest,
      legendary: isHollow.reduce((sum, one) => sum + one, 0),
      severalPaths: severalPaths.reduce((sum, one) => sum + one, 0),
    }
  }

  chart(): SkyChart {
    return this.#chart
  }

  /** `null` for a number that is no star. */
  star(star: number): StarView | null {
    const { rows, foundFrom, generations, severalPaths } = this.#stars
    const row = rows[star]
    if (row === undefined) return null
    const { graph } = this.tree
    return {
      person: relatedPerson(this.tree, this.#viewer, row),
      generation: generations[star],
      branch: pathGrandparent(graph, nearestOnPath(this.#stars, star))?.branch ?? null,
      severalPaths: severalPaths[star] === 1,
      // The star below is a child only when nobody without a star is between the two.
      child: this.#starOf(foundFrom[row]),
      father: this.#starOf(graph.fatherOf[row]),
      mother: this.#starOf(graph.motherOf[row]),
      near: this.#near(row),
    }
  }

  /** From a generation on, nearest first. `page` counts from 0; one past the end is empty. */
  persons(asked: { constellation: number; generation: number; page: number }): SkyPersonsPage {
    const { rows, generations, severalPaths } = this.#stars
    const { constellationOf } = this.#chart
    const start = asked.page * SKY_PAGE
    const stars: number[] = []
    let total = 0
    for (let star = 0; star < rows.length; star++) {
      if (constellationOf[star] !== asked.constellation) continue
      if (generations[star] < asked.generation) continue
      if (total >= start && stars.length < SKY_PAGE) stars.push(star)
      total++
    }
    return {
      total,
      rows: stars.map((star) => ({
        ...surnamePerson(this.tree, this.tree.graph.persons[rows[star]].id, generations[star]),
        severalPaths: severalPaths[star] === 1,
      })),
    }
  }

  #near(row: number): StarView['near'] {
    const { persons, fatherOf, motherOf, childrenOf } = this.tree.graph
    const children = childrenOf.values.subarray(
      childrenOf.offsets[row],
      childrenOf.offsets[row + 1]
    )
    const near = new Set([fatherOf[row], motherOf[row]])
    for (const child of children) {
      if (this.#starOf(child) === NO_STAR) continue
      for (const one of [child, fatherOf[child], motherOf[child]]) near.add(one)
    }
    near.delete(row)
    return [...near]
      .map((one) => ({ one, star: this.#starOf(one) }))
      .filter(({ star }) => star !== NO_STAR)
      .map(({ one, star }) => ({ id: persons[one].id, star }))
  }

  #starOf(row: number): number {
    return this.#stars.starOf[row] ?? NO_STAR
  }
}
