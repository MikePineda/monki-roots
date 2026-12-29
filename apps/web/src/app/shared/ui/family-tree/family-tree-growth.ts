import type { TreeLayout, TreeSpot } from './family-tree-layout'
import { LINES_FROM, nearestPerson } from './family-tree-sight'
import { FRAME_FROM } from './family-tree-sizes'
import type { TreePoint, TreeStage, TreeWindow } from './family-tree-window'

/** What opens is at most this far from the stage, as a part of it: half a screen away. */
const OPEN_WITHIN = 0.5
/** What is this near is not folded. Farther than what opens, or it would open again at once. */
const KEPT_WITHIN = 1

/**
 * The notes of what is not drawn, on the stage or half of it away, by their ids and the
 * nearest to its middle first. A line of dots without lines between them says nothing, so
 * there it waits until somebody comes nearer. With `anywhere`, whatever is not drawn.
 */
export function edgesNear(
  layout: TreeLayout,
  window: TreeWindow,
  stage: TreeStage,
  anywhere = false
): string[] {
  const away = awayFrom(layout, window, stage)
  const near: { id: string; middle: number }[] = []
  for (const spot of layout.spots) {
    if (spot.mark.kind !== 'more') continue
    const { outside, middle } = away(spot)
    const isSeen = layout.rows.get(spot.row)!.room * window.zoom >= LINES_FROM
    if (anywhere || (isSeen && outside <= OPEN_WITHIN)) near.push({ id: spot.mark.id, middle })
  }
  return near.sort((a, b) => a.middle - b.middle).map(({ id }) => id)
}

/** The places that are on the stage, or as far from it as the stage is wide or tall. */
export function placesNear(layout: TreeLayout, window: TreeWindow, stage: TreeStage): string[] {
  const away = awayFrom(layout, window, stage)
  return layout.spots
    .filter((spot) => spot.mark.kind !== 'more' && away(spot).outside <= KEPT_WITHIN)
    .map(({ mark }) => mark.id)
}

/** How far the foot of a card is from the stage and from its middle, as parts of the stage. */
function awayFrom({ rows }: TreeLayout, { zoom, x, y }: TreeWindow, stage: TreeStage) {
  const tall = stage.height - stage.top
  return (spot: TreeSpot) => {
    const across = (x + spot.x * zoom) / stage.width
    const down = (y + rows.get(spot.row)!.foot * zoom - stage.top) / tall
    return {
      outside: Math.max(-across, across - 1, -down, down - 1, 0),
      middle: Math.hypot(across - 0.5, down - 0.5),
    }
  }
}

/**
 * Who stays where they are while the drawing grows: whoever is under the finger, then whoever
 * has the focus of the keyboard when that is on the stage, a note too, or whoever stands
 * nearest to its middle. That is measured to their foot, which is what is kept in place: a
 * face with a name has its foot far below the face.
 */
export function anchorOf(
  layout: TreeLayout,
  window: TreeWindow,
  stage: TreeStage,
  { finger, cursor }: { finger: TreePoint | null; cursor: string | null }
): TreeSpot {
  const { zoom, x, y } = window
  const spot = cursor === null ? undefined : layout.byId.get(cursor)
  if (finger === null && spot !== undefined) {
    if (awayFrom(layout, window, stage)(spot).outside === 0) return spot
  }
  const at = finger ?? { x: stage.width / 2, y: stage.height / 2 }
  const standing = finger === null ? standingNearest(layout, window, stage, at) : undefined
  return standing ?? nearestPerson(layout, zoom, { x: at.x - x, y: at.y - y })!.spot
}

/** Whoever has a face on the stage and their foot nearest to a point; among dots, nobody. */
function standingNearest(
  layout: TreeLayout,
  window: TreeWindow,
  stage: TreeStage,
  at: TreePoint
): TreeSpot | undefined {
  const { zoom, x, y } = window
  const away = awayFrom(layout, window, stage)
  let nearest: { spot: TreeSpot; distance: number } | undefined
  for (const spot of layout.spots) {
    const { room, foot } = layout.rows.get(spot.row)!
    if (spot.mark.kind === 'more' || room * zoom < FRAME_FROM) continue
    const distance = Math.hypot(x + spot.x * zoom - at.x, y + foot * zoom - at.y)
    if (distance >= (nearest?.distance ?? Infinity) || away(spot).outside > 0) continue
    nearest = { spot, distance }
  }
  return nearest?.spot
}

/**
 * The window of the next drawing that has that card where it was and as large as it was. What
 * grew can have made all cards above the grandparents smaller by one factor, and the zoom
 * takes it back.
 */
export function anchoredWindow(
  before: TreeLayout,
  after: TreeLayout,
  { zoom, x, y }: TreeWindow,
  anchor: TreeSpot
): TreeWindow {
  const now = after.byId.get(anchor.mark.id)
  if (now === undefined) return { zoom, x, y }
  const [was, is] = [before.rows.get(anchor.row)!, after.rows.get(now.row)!]
  const next = was.room === is.room ? zoom : (zoom * was.room) / is.room
  return {
    zoom: next,
    x: x + anchor.x * zoom - now.x * next,
    y: y + was.foot * zoom - is.foot * next,
  }
}
