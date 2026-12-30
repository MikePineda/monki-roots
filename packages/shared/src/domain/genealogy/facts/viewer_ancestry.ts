import { ancestorsInOrder } from '../ancestor_order.ts'
import { eventPlace } from '../event_place.ts'
import { credibleEventYear } from '../recorded_credible_year.ts'
import { isRecorded, personIndex } from '../tree_graph.ts'
import type { Place } from '../tree_graph.ts'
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
  /** By graph position, for `deceased` only: signed years as recorded, `NaN` without one that can be true. */
  readonly birthYears: Float64Array
  readonly deathYears: Float64Array
  /** The same for the places (`eventPlace`), `null` when the tree does not say. */
  readonly birthPlaces: readonly (Place | null)[]
  readonly deathPlaces: readonly (Place | null)[]
}

export const viewerAncestry = rememberLastViewer((graph, viewerId): ViewerAncestry => {
  const { persons } = graph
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
    // Whoever is no record is on the way up and is nobody to tell a fact about.
    if (row === viewer || person.living || !isRecorded(graph, row)) continue
    deceased[deceasedCount++] = row
    if (isNameable(person)) nameable[nameableCount++] = row
    birthYears[row] = credibleEventYear(graph, row, 'birth') ?? Number.NaN
    deathYears[row] = credibleEventYear(graph, row, 'death') ?? Number.NaN
    birthPlaces[row] = eventPlace(graph, person.birth)
    deathPlaces[row] = eventPlace(graph, person.death)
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
