import type { TreeBox, TreeLayout, TreeSpot } from './family-tree-layout'
import { FULL_FROM, SMALL_FROM, focusFrom, nameFrom } from './family-tree-sizes'
import { boxAround, placed } from './family-tree-sight'
import type { TreeStage, TreeWindow } from './family-tree-window'

/** Between a whole card and an edge. Less than two rows have between them. */
export const FRAME_MARGIN = 6
/** The generations that have their names when the drawing opens: the grandparents. */
const NEAREST = 2
/** A stage so wide has the names of many children beside each other. */
const ROOMY = 600
export const isRoomyStage = ({ width }: { width: number }) => width >= ROOMY
/** Halvings between the smallest zoom and the largest. */
const TRIES = 12

/**
 * The view that nobody has moved yet: a whole tree, and no part of another generation. It has
 * the focus with its name, as many generations over it as fit completely, however small the
 * far ones are, the partners, and the children when there is room left, or when they would be
 * cut without them. Of the zooms with the same generations it has the largest.
 */
export function openingFrame(layout: TreeLayout, stage: TreeStage): TreeWindow {
  const { spots } = layout
  const [focus] = spots
  const beside = spots.filter(({ row, child }) => row === 0 && child < 0).slice(1)
  const children = spots.filter(({ row }) => row < 0)
  // What grew on the drawing is no part of its first view, however much of it there is.
  const above = rowsAbove(layout, [focus])
    .slice(0, layout.start + 1)
    .map(outermost)
  // So near that the whole name of each of them is there.
  const near = [...layout.rows.values()].filter(({ isNear }) => isNear)
  const most = Math.max(FULL_FROM * layout.text, ...near.map(({ fullFrom }) => fullFrom))
  const named = nameFrom(layout.text)
  const farthest = Math.min(named, focusFrom(layout.text))
  // The nearest family with its names, and only where it does not fit without them.
  const family = Math.min(above.length, NEAREST)
  const tries = [
    { least: named, rows: family },
    { least: named, rows: Math.min(above.length, 1) },
    { least: farthest, rows: Math.min(above.length, 1) },
    { least: farthest, rows: 0 },
  ]
  // Without the last partners rather than without the parents, and then without either.
  for (const { least, rows } of tries) {
    const zooms = { least, most }
    for (let partners = beside.length; partners >= 0; partners--) {
      const base = [focus, ...beside.slice(0, partners)]
      const own = { ...stage, zooms, beyond: beside[partners] }
      const found = growing(layout, own, base, above)
      const count = found.length - 1
      if (count < rows) continue
      const cards = [...base, ...above.slice(0, count).flat()]
      return fitted(layout, own, [...cards, ...children]) ?? found[count]
    }
  }
  // Not even the focus may fit: its foot does, in the middle.
  return { zoom: farthest, x: stage.width / 2, y: stage.height - FRAME_MARGIN }
}

/** As the opening, for somebody who is not the focus: they, and whoever is above them. */
export function frameFrom(layout: TreeLayout, from: TreeSpot, stage: TreeStage): TreeWindow | null {
  const couple = coupleOf(layout, from)
  const above = rowsAbove(layout, couple)
  return tallest(layout, stage, couple, above) ?? tallest(layout, stage, [from], [])
}

/**
 * The end of a line: what leads farther up or the last who is known, and below it as many
 * generations of that line as fit, each with the other parent. The line is in the middle.
 */
export function frameOfLine(
  layout: TreeLayout,
  end: TreeSpot,
  stage: TreeStage
): TreeWindow | null {
  const { spots } = layout
  const below: TreeSpot[][] = []
  for (let at = end.child; at >= 0; at = spots[at].child) {
    below.push(at === 0 ? [spots[0]] : coupleOf(layout, spots[at]))
  }
  const children = spots.filter(({ row }) => row < 0)
  if (children.length > 0) below.push(children)
  return (
    tallest(layout, stage, coupleOf(layout, end), below) ?? tallest(layout, stage, [end], below)
  )
}

type FrameStage = TreeStage & {
  /** Whoever is in the same row and has no room. */
  beyond?: TreeSpot
  /** Without them everybody in the frame has a name. */
  zooms?: { least: number; most: number }
}

/** With one row more each time, for as long as they fit. */
function growing(
  layout: TreeLayout,
  stage: FrameStage,
  base: readonly TreeSpot[],
  rows: readonly TreeSpot[][]
): TreeWindow[] {
  const frames: TreeWindow[] = []
  const cards = [...base]
  for (let count = 0; count <= rows.length; count++) {
    if (count > 0) cards.push(...rows[count - 1])
    const frame = fitted(layout, stage, cards)
    if (frame === null) break
    frames.push(frame)
  }
  return frames
}

const tallest = (...given: Parameters<typeof growing>) => growing(...given).at(-1) ?? null

function namingZooms({ spots, rows, text }: TreeLayout, cards: readonly TreeSpot[]) {
  // Many children share the room of four, so they may be frames without a name.
  const others = cards.filter((spot) => spot !== spots[0] && spot.row >= 0)
  const smallest = Math.min(1, ...others.map(({ row }) => rows.get(row)!.room))
  return {
    least: (SMALL_FROM * (others.length > 0 ? text : 1)) / smallest,
    most: (FULL_FROM * text) / smallest,
  }
}

/** With those cards whole and as large as they fit, or nothing. */
function fitted(
  layout: TreeLayout,
  stage: FrameStage,
  cards: readonly TreeSpot[]
): TreeWindow | null {
  const { least, most } = stage.zooms ?? namingZooms(layout, cards)
  // Beside what is in the corner, or else over all of it.
  const stages = stage.corner
    ? [stage, { ...stage, corner: undefined, height: stage.height - stage.corner.height }]
    : [stage]
  for (const one of stages) {
    const at = (zoom: number) => framed(layout, one, cards, zoom)
    let best = at(least)
    if (best === null) continue
    let [from, to] = [least, most]
    for (let tries = 0; tries < TRIES; tries++) {
      const zoom = tries === 0 ? to : (from + to) / 2
      const window = at(zoom)
      if (window === null) to = zoom
      else [from, best] = [zoom, window]
    }
    return best
  }
  return null
}

function framed(
  layout: TreeLayout,
  stage: FrameStage,
  cards: readonly TreeSpot[],
  zoom: number
): TreeWindow | null {
  const [side, top, bottom] = [
    (stage.side ?? 0) + FRAME_MARGIN,
    stage.top + FRAME_MARGIN,
    stage.height - FRAME_MARGIN,
  ]
  const boxes = cards.map((spot) => boxAround(placed(layout, spot, zoom)))
  const box = around(boxes)
  if (box.right - box.left > stage.width - 2 * side || box.bottom - box.top > bottom - top) {
    return null
  }
  // Half a margin when somebody comes right after: then the edge is between the two.
  const end = stage.width - side + (stage.beyond ? FRAME_MARGIN / 2 : 0)
  let x = (stage.width - box.left - box.right) / 2
  if (stage.beyond) {
    const next = boxAround(placed(layout, stage.beyond, zoom))
    x = Math.max(x, Math.min(stage.width - next.left, end - box.right))
  }
  // The next rows stay outside: the one above in any case, the one below if that is possible.
  const { rows } = layout
  const shown = cards.map(({ row }) => row)
  const [above, below] = [rows.get(Math.max(...shown) + 1), rows.get(Math.min(...shown) - 1)]
  let y = (top + bottom - box.top - box.bottom) / 2
  const lowest = below
    ? stage.height - (below.foot - below.tall * below.room) * zoom - GAP
    : -Infinity
  y = Math.max(y, lowest, top - box.top)
  if (above) {
    // Among dots the next row is nearer than a margin, and they may use it.
    const foot = (above.foot + above.hang * above.room) * zoom
    y = Math.max(stage.top - box.top, Math.min(y, stage.top - foot))
  }
  y = Math.min(bottom - box.bottom, y)
  const { corner } = stage
  if (corner) {
    // Beside it, a little out of the middle, rather than without a generation.
    const [right, over] = [corner.width + FRAME_MARGIN, stage.height - corner.height]
    const low = boxes.filter(({ bottom }) => y + bottom > over)
    x = Math.max(x, ...low.map(({ left }) => right - left))
    if (x + box.right > end) return null
  }
  return { zoom, x, y }
}

/** A row is a little taller than its cards, the nearest ones by the least. */
const GAP = 6

function around(boxes: readonly TreeBox[]): TreeBox {
  return {
    left: Math.min(...boxes.map(({ left }) => left)),
    right: Math.max(...boxes.map(({ right }) => right)),
    top: Math.min(...boxes.map(({ top }) => top)),
    bottom: Math.max(...boxes.map(({ bottom }) => bottom)),
  }
}

/** Somebody with the other parent of the same child, when that one is drawn. */
function coupleOf({ spots }: TreeLayout, spot: TreeSpot): TreeSpot[] {
  if (spot.child < 0) return [spot]
  return spots.filter(({ child }) => child === spot.child)
}

/** Whoever says how far a row goes: a generation can have thousands and those of a kind are alike. */
function outermost(row: readonly TreeSpot[]): TreeSpot[] {
  const ends = new Map<string, [TreeSpot, TreeSpot]>()
  for (const spot of row) {
    const { kind } = spot.mark
    const [left, right] = ends.get(kind) ?? [spot, spot]
    ends.set(kind, [spot.x < left.x ? spot : left, spot.x > right.x ? spot : right])
  }
  return [...new Set([...ends.values()].flat())]
}

/** Whoever is above them, one generation after another. */
function rowsAbove({ spots }: TreeLayout, from: readonly TreeSpot[]): TreeSpot[][] {
  const reached = new Map<number, number>(from.map((spot) => [spots.indexOf(spot), 0]))
  const rows: TreeSpot[][] = []
  for (const [at, spot] of spots.entries()) {
    const below = reached.get(spot.child)
    if (below === undefined) continue
    reached.set(at, below + 1)
    ;(rows[below] ??= []).push(spot)
  }
  return rows
}
