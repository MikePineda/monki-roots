import { ancestorsInOrder } from '../ancestor_order.ts'
import { personIndex } from '../tree_graph.ts'
import type { LifeEvent, Place } from '../tree_graph.ts'
import { isNameable } from './fact_person.ts'
import { rememberLastViewer } from './last_viewer_memo.ts'

/** What most facts ask about the viewer's ancestors, read from the persons once. */
export interface ViewerAncestry {
  /** Graph position of the viewer. */
  readonly viewer: number
  /** The viewer and every ancestor, living ones too, children before their parents. */
  readonly everybody: Int32Array
  /** The ancestors who are not living, in the same order. The viewer is not one of them. */
  readonly deceased: Int32Array
  /** Those of `deceased` whom a fact may name. */
  readonly nameable: Int32Array
  /** By graph position, for `deceased` only: signed years as recorded, `NaN` when there is none. */
  readonly birthYears: Float64Array
  readonly deathYears: Float64Array
  /** The same for the places, `null` when the tree does not say. */
  readonly birthPlaces: readonly (Place | null)[]
  readonly deathPlaces: readonly (Place | null)[]
}

export const viewerAncestry = rememberLastViewer((graph, viewerId): ViewerAncestry => {
  const { persons, placesById } = graph
  const placeOf = (event: LifeEvent | null) =>
    event === null || event.placeId === null ? null : (placesById.get(event.placeId) ?? null)
  const viewer = personIndex(graph, viewerId)
  const everybody = ancestorsInOrder(graph, viewer)
  const deceased = new Int32Array(everybody.length)
  const nameable = new Int32Array(everybody.length)
  const birthYears = new Float64Array(persons.length).fill(Number.NaN)
  const deathYears = new Float64Array(persons.length).fill(Number.NaN)
  const birthPlaces = new Array<Place | null>(persons.length).fill(null)
  const deathPlaces = new Array<Place | null>(persons.length).fill(null)
  let deceasedCount = 0
  let nameableCount = 0
  for (const row of everybody) {
    const person = persons[row]
    if (row === viewer || person.living) continue
    deceased[deceasedCount++] = row
    if (isNameable(person)) nameable[nameableCount++] = row
    birthYears[row] = person.birth?.year ?? Number.NaN
    deathYears[row] = person.death?.year ?? Number.NaN
    birthPlaces[row] = placeOf(person.birth)
    deathPlaces[row] = placeOf(person.death)
  }
  return {
    viewer,
    everybody,
    deceased: deceased.subarray(0, deceasedCount),
    nameable: nameable.subarray(0, nameableCount),
    birthYears,
    deathYears,
    birthPlaces,
    deathPlaces,
  }
})
