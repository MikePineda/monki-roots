import type { TreeAncestor, TreeDrawing, TreeMark } from './family-tree-marks'
import { cardHeights, type RowSizes } from './family-tree-sizes'

/**
 * Where everybody stands, whatever the zoom is. Lengths are in rooms: one is what a card
 * near the focus has across, and the zoom says how many pixels that is.
 */
export interface TreeLayout {
  /** The ancestors that take room in their order, then the partners, then the children. */
  spots: TreeSpot[]
  /** By `TreeMark.id`. */
  byId: ReadonlyMap<string, TreeSpot>
  rows: ReadonlyMap<number, TreeRow>
  /** Half of what the card of the focus has across. */
  focusHalf: number
  box: TreeBox
  text: number
  /** The generations that decide how large a card is. */
  start: number
}

export interface TreeSpot {
  mark: TreeMark
  /** 0 for the focus and the partners, up from there, -1 for the children. */
  row: number
  /** The middle of the card, from the middle of the focus. */
  x: number
  /** Whoever hangs from this one, in `spots`; -1 for the focus and for its family. */
  child: number
  /** How many rooms they have: two for a pair of rings. */
  wide: number
  /** On which side nobody knows the other parent of the child. */
  gap: 'left' | 'right' | null
  /** Nobody knows either parent. */
  isEnd: boolean
}

export interface TreeRow extends RowSizes {
  /** Where the cards stand, from the foot of the focus: negative upwards. */
  foot: number
}

export interface TreeBox {
  left: number
  top: number
  right: number
  bottom: number
}

/**
 * The room of a whole generation: four grandparents beside each other. One with more persons
 * than that has smaller ones, so the parents of the focus stay together however many
 * generations are drawn, and coming nearer is the way to read the farthest.
 */
const GENERATION = 4
/**
 * From the children to the grandparents there is more between one and the next, so that each
 * has a name under a face long before it is as large as a card.
 */
const APART = 1.4
/** So many children beside each other have names; more than that have smaller cards. */
const CHILDREN = { narrow: 4, roomy: 9 }
/**
 * The rooms that the grandparents and the parents have at most from the first card to the
 * last, so that a phone has their names side by side. Branches that push them farther apart
 * have smaller cards from there up.
 */
const NEAR = { row: 2, widest: 5.3, smaller: 0.75 }
/** The room of a short dashed line to a parent whom nobody knows. */
const GAP = 0.3
/** Of the focus alone, and beside a partner. */
const FOCUS_HALF = { alone: 1.5, beside: 1.15 }
/** Between the focus and the children, for the lines to each. */
const TO_CHILDREN = 0.45

/**
 * A tidy tree. A child stands under the middle of both parents, or under the one who is
 * known, and two branches are as close as their nearest cards allow in any generation. Only
 * somebody who is known takes room, so a line that goes on alone is a narrow branch. A
 * generation has cards of one size, never larger than those of the one below. No recursion:
 * a line can have any length.
 *
 * What grows on the first drawing changes the size of nobody in it, and has cards of one size
 * of its own: as large as those of the last generation, and smaller by whole steps once they
 * push the grandparents apart. Among them nobody sees such a step, because the zoom takes it
 * back (`anchoredWindow`).
 */
export function treeLayout(drawing: TreeDrawing, text: number, isRoomy = false): TreeLayout {
  const { partners, children, start = Infinity } = drawing
  const { spots, ancestors } = ancestorSpots(drawing.ancestors)
  const rows = roomyRows(ancestors, start)
  const grown = ancestors.findIndex(({ row }) => row > start)
  const named = isRoomy ? CHILDREN.roomy : CHILDREN.narrow
  rows.set(-1, Math.min(1, named / Math.max(1, children.length)))
  // The rows come one after another, so the first drawing is the beginning.
  settle(grown < 0 ? ancestors : ancestors.slice(0, grown), rows, NEAR.row)
  if (grown >= 0) {
    const last = rows.get(start)!
    for (const row of rows.keys()) if (row > start) rows.set(row, last)
    settle(ancestors, rows, start)
  }
  const kid = apartOf(-1, rows.get(-1)!)

  const focusHalf = partners.length > 0 ? FOCUS_HALF.beside : FOCUS_HALF.alone
  for (const [at, mark] of partners.entries()) {
    spots.push({ ...FAMILY, mark, row: 0, x: focusHalf + (at + 0.5) * APART })
  }
  const half = (children.length * kid) / 2
  // Under the couple, and a wide row no farther to the side than the couple itself.
  const right = partners.length === 0 ? half : Math.max(focusHalf + partners.length * APART, half)
  const middle = Math.min(
    partners.length === 0 ? 0 : focusHalf + ((partners.length - 1) / 2) * APART,
    right - half
  )
  for (const [at, mark] of children.entries()) {
    spots.push({ ...FAMILY, mark, row: -1, x: middle + (at - (children.length - 1) / 2) * kid })
  }

  const layout = {
    ...{ spots, focusHalf, text, start, rows: standingRows(spots, rows, text) },
    byId: new Map(spots.map((spot) => [spot.mark.id, spot])),
  }
  return { ...layout, box: boxOf(layout) }
}

/** Sets them across, with the cards over that row small enough for the grandparents. */
function settle(ancestors: readonly TreeSpot[], rows: Map<number, number>, above: number): void {
  const room = (row: number) => rows.get(row)!
  setAcross(ancestors, room)
  for (let width; (width = nearWidth(ancestors)) > NEAR.widest;) {
    // Cards this much smaller can still be too wide, because the others stay as they are, and
    // never too small: the steps before this one need no try of their own.
    const steps = Math.ceil(Math.log(NEAR.widest / width) / Math.log(NEAR.smaller))
    const factor = NEAR.smaller ** Math.max(1, steps)
    for (const [row, own] of rows) if (row > above) rows.set(row, own * factor)
    setAcross(ancestors, room)
  }
}

/** Between the middles of two cards of a row. */
const apartOf = (row: number, room: number) => (row <= NEAR.row ? room * APART : room)

const FAMILY = { child: -1, gap: null, isEnd: false, wide: 1 }

/** A gap is no spot of its own: whoever is beside or below it says so. */
function ancestorSpots(marks: readonly TreeAncestor[]) {
  const spots: TreeSpot[] = []
  const places = new Int32Array(marks.length).fill(-1)
  for (const [at, mark] of marks.entries()) {
    const child = places[mark.child] ?? -1
    if (mark.kind === 'end' && !mark.missing) spots[child].isEnd = true
    // An `outside` is no spot either, and no gap: nobody beside it says anything. Only who is
    // missed in the nearest family has a place of their own.
    const isNobody = mark.kind === 'unknown' || mark.kind === 'outside' || mark.kind === 'end'
    if (isNobody && !mark.missing) continue
    // The father goes right before the mother.
    const isGap = (other: TreeAncestor | undefined) =>
      other?.kind === 'unknown' && !other.missing && other.child === mark.child
    const gap = isGap(marks[at + 1]) ? 'right' : isGap(marks[at - 1]) ? 'left' : null
    const wide = mark.kind === 'end' ? 2 : 1
    const spot = { mark, row: mark.generation, x: 0, child, wide, gap, isEnd: false } as const
    places[at] = spots.push({ ...spot }) - 1
  }
  return { spots, ancestors: [...spots] }
}

function roomyRows(ancestors: readonly TreeSpot[], start: number): Map<number, number> {
  const persons: number[] = []
  for (const { row, mark, wide } of ancestors) {
    persons[row] = (persons[row] ?? 0) + (mark.kind === 'more' ? 0 : wide)
  }
  const rows = new Map<number, number>()
  let room = 1
  for (const [row, count] of persons.entries()) {
    if (row <= start) room = Math.min(room, GENERATION / Math.max(1, count))
    rows.set(row, room)
  }
  return rows
}

function nearWidth(ancestors: readonly TreeSpot[]): number {
  let [left, right] = [0, 0]
  for (const { row, x } of ancestors) {
    if (row > NEAR.row) continue
    left = Math.min(left, x)
    right = Math.max(right, x)
  }
  return right - left + 1
}

/** From the middle of the focus, for each ancestor. */
function setAcross(spots: readonly TreeSpot[], room: (row: number) => number): void {
  const parents: number[][] = spots.map(() => [])
  for (const [at, { child }] of spots.entries()) if (child >= 0) parents[child].push(at)

  // From the farthest to the focus: the edges of each branch, from its foot up and seen from
  // its foot. They are kept from the top down, so the next one below is one more at the end.
  const edges: { left: number[]; right: number[]; shift: number }[] = []
  const shift = new Float64Array(spots.length)
  for (let at = spots.length - 1; at >= 0; at--) {
    const { row, gap, wide } = spots[at]
    const half = (apartOf(row, room(row)) * wide) / 2
    const own = {
      left: -half - (gap === 'left' ? GAP * room(row) : 0),
      right: half + (gap === 'right' ? GAP * room(row) : 0),
    }
    const [father, mother] = parents[at]
    if (father === undefined) {
      edges[at] = { left: [own.left], right: [own.right], shift: 0 }
      continue
    }
    if (mother === undefined) {
      edges[at] = edges[father]
    } else {
      const [one, other] = [edges[father], edges[mother]]
      const shared = Math.min(one.left.length, other.left.length)
      let apart = 0
      for (let up = 1; up <= shared; up++) {
        const [right, left] = [one.right.at(-up)!, other.left.at(-up)!]
        apart = Math.max(apart, right + one.shift - (left + other.shift))
      }
      shift[father] = -apart / 2
      shift[mother] = apart / 2
      one.shift -= apart / 2
      other.shift += apart / 2
      edges[at] = joined(one, other, shared)
    }
    edges[at].left.push(own.left - edges[at].shift)
    edges[at].right.push(own.right - edges[at].shift)
  }
  for (let at = 1; at < spots.length; at++) {
    spots[at].x = spots[spots[at].child].x + shift[at]
  }
}

interface Edges {
  left: number[]
  right: number[]
  /** To add to all of them: moving a long branch then costs nothing. */
  shift: number
}

/** Into the taller of the two, so a long line is not copied at each of its steps. */
function joined(one: Edges, other: Edges, shared: number): Edges {
  const [tall, isOne] = one.left.length >= other.left.length ? [one, true] : [other, false]
  for (let up = 1; up <= shared; up++) {
    const at = tall.left.length - up
    if (isOne) tall.right[at] = other.right.at(-up)! + other.shift - one.shift
    else tall.left[at] = one.left.at(-up)! + one.shift - other.shift
  }
  return tall
}

const sizesOf = (row: number, room: number) => ({
  room,
  apart: apartOf(row, room),
  isNear: row <= NEAR.row,
})

/** Stands each row on the one below it. */
function standingRows(
  spots: readonly TreeSpot[],
  rooms: ReadonlyMap<number, number>,
  text: number
): Map<number, TreeRow> {
  const heights = cardHeights(spots, text, (row) => row <= NEAR.row)
  const rows = new Map<number, TreeRow>()
  let foot = 0
  for (let row = 0; rooms.has(row); row++) {
    const [room, own] = [rooms.get(row)!, heights.get(row)!]
    // What hangs from a card is over the row below it.
    foot -= row === 0 ? 0 : own.hang * room
    rows.set(row, { ...own, ...sizesOf(row, room), foot })
    foot -= own.tall * room
  }
  const below = heights.get(-1)
  if (below) {
    const room = rooms.get(-1)!
    const from = heights.get(0)!.hang + TO_CHILDREN + below.tall * room
    rows.set(-1, { ...below, ...sizesOf(-1, room), foot: from })
  }
  return rows
}

function boxOf({ spots, rows, focusHalf }: Omit<TreeLayout, 'box'>): TreeBox {
  const box = { left: -focusHalf, right: focusHalf, top: 0, bottom: 0 }
  for (const { x, row, wide } of spots) {
    const { room, apart, foot, tall, hang } = rows.get(row)!
    box.left = Math.min(box.left, x - (apart * wide) / 2)
    box.right = Math.max(box.right, x + (apart * wide) / 2)
    box.top = Math.min(box.top, foot - tall * room)
    box.bottom = Math.max(box.bottom, foot + hang * room)
  }
  return box
}
