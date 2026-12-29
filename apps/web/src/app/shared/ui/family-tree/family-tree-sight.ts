import type { TreeBox, TreeLayout, TreeSpot } from './family-tree-layout'
import type { TreeMark } from './family-tree-marks'
import {
  ACTION,
  edgeHeight,
  faceOf,
  focusFace,
  focusBox,
  focusHeight,
  focusSize,
  heightOf,
  referenceSize,
  referenceWidth,
  smallFocusHeight,
  personSize,
  sizeOf,
  widthOf,
  type TreeCardSize,
} from './family-tree-sizes'

/** A card on the page, in pixels from the foot of the focus. */
export interface PlacedMark {
  mark: TreeMark
  row: number
  /** The middle of the foot. */
  x: number
  y: number
  width: number
  height: number
  size: TreeCardSize
  /** Across the circle, from the top of the card; the two circles of a pair are alike. */
  face: number
  /** Below the foot, for what the card offers besides itself. */
  hang: number
}

/** All dots of one size and one look: a line without length for each, so one element is enough. */
export interface TreeDots {
  id: string
  path: string
  width: number
  /** Nobody has a portrait of them. */
  isHollow: boolean
}

export interface TreeSight {
  cards: PlacedMark[]
  dots: TreeDots[]
  /** `d` of three paths, however many lines there are. */
  lines: { descent: string; couple: string; gap: string }
  /** Whoever is drawn in full above the focus, by generation, as a card or as a dot. */
  persons: ReadonlyMap<number, PersonsOfRow>
}

/** From the left to the right. All of them have the same foot and are as large. */
export interface PersonsOfRow {
  spots: TreeSpot[]
  y: number
  width: number
  height: number
}

/** More framed portraits than these at once say nothing and cost a lot: the farthest are dots. */
export const MOST_FRAMES = 240
/** Smaller than this, across: only the dots, which already touch, and no lines between them. */
export const LINES_FROM = 2.5
/** Wide enough to be a ring. */
const RING_FROM = 4
/** A line down to the focus ends at its ring, and not at the face inside it. */
const RING = 4
/** Between the lines of a focus with several partners. */
const NEXT_COUPLE = 9
/** A dashed line to nobody, as a part of the room and in pixels. */
const STUB = { share: 0.3, most: 28 }

/** Where somebody is and how large, in pixels. */
export function placed(layout: TreeLayout, spot: TreeSpot, zoom: number): PlacedMark {
  const { rows, text, focusHalf } = layout
  const { mark, row, wide } = spot
  const own = rows.get(row)!
  const { room, apart, foot, full } = own
  const person = personSize(own, zoom, text)
  const at = { mark, row, x: spot.x * zoom, y: foot * zoom }
  const actions = (mark.actions?.length ?? 0) * ACTION
  if (spot === layout.spots[0]) {
    const size = focusSize(focusHalf, zoom, text, own.focusFullFrom)
    const width = focusBox(size, focusHalf, zoom, text)
    // As tall as whoever is beside it, once they have their whole name too.
    const face = focusFace(size, width, person.size === 'small' ? person.face : 0)
    const height =
      size === 'full'
        ? Math.max(focusHeight(mark, text), person.size === 'full' ? full : 0)
        : size === 'small'
          ? smallFocusHeight(face, text)
          : heightOf(size, width, full, text)
    return { ...at, size, width, height, face, hang: size === 'full' ? actions : 0 }
  }
  const pixels = room * zoom
  const isReference = mark.kind === 'reference'
  // Neither who is drawn elsewhere nor who is missing has more to say from nearer.
  const isLesser = isReference || mark.missing === true
  const hang = person.size === 'full' ? actions : 0
  let one: PlacedMark
  if (mark.kind === 'person' && !isLesser) one = { ...at, ...person, hang }
  else {
    const size = isLesser ? referenceSize(sizeOf(pixels, text)) : sizeOf(pixels, text)
    const across = (isReference ? referenceWidth : widthOf)(
      size,
      size === 'small' ? apart * zoom : pixels,
      text
    )
    const height =
      mark.kind === 'more' ? edgeHeight(size, text) : heightOf(size, across, full, text)
    const width = across + (wide - 1) * apart * zoom
    const face = faceOf(size, across, isLesser)
    one = { ...at, size, width, height, face, hang: size === 'full' ? actions : 0 }
  }
  // A couple is joined at one height, whatever the size of each face.
  if (row === 0) one.y += faceMiddle(placed(layout, layout.spots[0], zoom)) - faceMiddle(one)
  else if (isLesser) one.y += faceMiddle({ ...person, y: at.y }) - faceMiddle(one)
  return one
}

/** How high the middle of a face is, where the lines of a couple meet. */
export function faceMiddle({
  y,
  height,
  size,
  face,
}: Pick<PlacedMark, 'y' | 'height' | 'size' | 'face'>): number {
  return size === 'full' || size === 'small' ? y - height + face / 2 : y - height / 2
}

/** What the persons of a generation share at a zoom. */
interface RowSight {
  y: number
  pixels: number
  /** From one to the next. */
  apart: number
  size: TreeCardSize
  width: number
  /** Where a line that comes down to one of them ends. */
  top: number
  /** Whether any part of it, or of the lines down to the next one, can be in sight. */
  isSeen: boolean
}

/**
 * What has to be on the page while that part of the drawing, in pixels from the foot of the
 * focus, is in sight. Everybody too small for a frame is in a few paths, so the number of
 * elements depends on the size of the stage and never on the one of the family. It runs for
 * each step of a pinch: whoever is out of sight costs a comparison and nothing else.
 */
export function treeSight(layout: TreeLayout, zoom: number, box: TreeBox): TreeSight {
  const { spots } = layout
  const cards: PlacedMark[] = []
  const dots = new Map<number, DotsOfRow>()
  const lines = new Lines(box)
  const rows = rowsInSight(layout, zoom, box)
  const persons = new Map<number, PersonsOfRow>()
  const addPerson = (spot: TreeSpot, y: number, width: number, height: number) => {
    if (spot.mark.kind !== 'person' || spot.row < 1) return
    const known = persons.get(spot.row)
    if (known) known.spots.push(spot)
    else persons.set(spot.row, { spots: [spot], y, width, height })
  }

  for (const [at, spot] of spots.entries()) {
    const row = rows.get(spot.row)!
    if (!row.isSeen) continue
    const x = spot.x * zoom
    const childX = spot.child < 0 ? x : spots[spot.child].x * zoom
    // Past the sides with its lines, which go no farther than the child and the other parent.
    const reach = Math.max(row.width, row.apart, at === 0 ? layout.focusHalf * 2 * zoom : 0)
    const other = 2 * childX - x
    if (Math.max(x, childX, other) + reach < box.left) continue
    if (Math.min(x, childX, other) - reach > box.right) continue

    const isDot = row.size === 'dot'
    // Among dots there is no room to say what is not drawn, or who is missing.
    if (isDot && !isSomebody(spot.mark)) continue
    // There can be thousands of these, at each step of a pinch.
    if (isDot && at > 0) {
      const half = row.width / 2
      const isOut = x - half > box.right || x + half < box.left
      if (!isOut && row.y - row.width <= box.bottom && row.y >= box.top) {
        addDot(dots, spot, x, row)
        addPerson(spot, row.y, row.width, row.width)
      }
      if (row.pixels < LINES_FROM) continue
    }
    const one = placed(layout, spot, zoom)
    if (isDot && at > 0) {
      one.size = 'dot'
      one.width = one.height = one.face = row.width
    } else if (isSeen(one, box)) {
      cards.push(one)
      addPerson(spot, one.y, one.width, one.height)
    }
    if (row.pixels < LINES_FROM) continue
    if (spot.child >= 0) {
      const childTop = rows.get(spots[spot.child].row)!.top
      const isCouple = spots[at + 1]?.child === spot.child
      const isSecond = spots[at - 1]?.child === spot.child
      if (isCouple) {
        const y = faceMiddle(one)
        lines.add(isDot ? 'descent' : 'couple', x, y, spots[at + 1].x * zoom, y)
        lines.add('descent', childX, y, childX, childTop)
      } else if (!isSecond) {
        // Behind the face and the name, which have the paper of the plate.
        lines.add('descent', x, faceMiddle(one), childX, childTop)
      }
    }
    if (isDot) continue
    if (spot.wide > 1) {
      const y = faceMiddle(one)
      lines.add('gap', x - row.apart / 2 + one.face / 2, y, x + row.apart / 2 - one.face / 2, y)
    }
    const stub = Math.min(STUB.most, row.pixels * STUB.share)
    if (spot.gap !== null) {
      const side = spot.gap === 'left' ? -1 : 1
      const [edge, y] = [x + (side * one.face) / 2, faceMiddle(one)]
      lines.add('gap', edge, y, edge + side * stub, y)
    }
    if (spot.isEnd) {
      const top = faceMiddle(one) - one.face / 2
      lines.add('gap', x, top, x, top - Math.min(stub, 16))
    }
  }
  familyLines(layout, zoom, lines)
  return {
    cards,
    dots: [...dots.values()],
    lines: lines.paths,
    persons,
  }
}

/** Of a generation, whoever has any part in that box. A reference is not there again. */
export function personsInView(
  { persons }: Pick<TreeSight, 'persons'>,
  generation: number,
  zoom: number,
  { left, right, top, bottom }: TreeBox
): TreeMark[] {
  const row = persons.get(generation)
  if (row === undefined || row.y < top || row.y - row.height > bottom) return []
  const half = row.width / 2
  const isIn = ({ x }: TreeSpot) => x * zoom + half >= left && x * zoom - half <= right
  return row.spots.filter(isIn).map(({ mark }) => mark)
}

function rowsInSight(layout: TreeLayout, zoom: number, box: TreeBox): Map<number, RowSight> {
  const { spots, rows, text } = layout
  const focus = placed(layout, spots[0], zoom)
  const sights = new Map<number, RowSight>()
  for (const [row, own] of rows) {
    const { room, apart, foot, tall, hang } = own
    const pixels = room * zoom
    const person = personSize(own, zoom, text)
    const { size, width } = person
    const below = rows.get(row - 1)?.foot ?? foot + hang * room
    const y = foot * zoom
    const top =
      row === 0
        ? faceMiddle(focus) - focus.face / 2 - RING
        : faceMiddle({ ...person, y }) - person.face / 2
    sights.set(row, {
      ...{ y, pixels, apart: apart * zoom, size, width, top },
      isSeen: (foot - tall * room) * zoom <= box.bottom && Math.max(foot, below) * zoom >= box.top,
    })
  }

  // The farthest rows are dots as soon as there would be too many frames.
  const counts: number[] = []
  for (const { row, x } of spots) {
    if (row <= 0) continue
    const { isSeen, size, width } = sights.get(row)!
    if (!isSeen || size === 'dot') continue
    if (x * zoom - width / 2 > box.right || x * zoom + width / 2 < box.left) continue
    counts[row] = (counts[row] ?? 0) + 1
  }
  let all = 0
  for (const [row, count = 0] of counts.entries()) {
    all += count
    const sight = sights.get(row)
    if (all <= MOST_FRAMES || sight?.size !== 'mini') continue
    sight.size = 'dot'
    sight.width = widthOf('dot', sight.pixels, text)
    sight.top = sight.y - sight.width
  }
  return sights
}

interface DotsOfRow extends TreeDots {
  last: number
}

/** Somebody drawn elsewhere, beside whoever is drawn there. */
const REFERENCE_DOT = 0.5
/** Two dots within a pixel are one stain: only the first is drawn. */
const SAME_DOT = 0.75

function addDot(
  dots: Map<number, DotsOfRow>,
  { mark, row }: TreeSpot,
  x: number,
  { y, width: whole }: RowSight
): void {
  const isReference = mark.kind === 'reference'
  const width = isReference ? whole * REFERENCE_DOT : whole
  const isHollow = !isReference && width >= RING_FROM && mark.portrait === undefined
  const key = row * 3 + (isReference ? 2 : isHollow ? 1 : 0)
  let group = dots.get(key)
  if (group === undefined) {
    group = { id: `${key}`, path: '', width, isHollow, last: -Infinity }
    dots.set(key, group)
  }
  if (Math.abs(x - group.last) < SAME_DOT) return
  group.last = x
  group.path += `M${tenth(x)} ${tenth(y - whole / 2)}h0`
}

const tenth = (value: number) => Math.round(value * 10) / 10

function familyLines(layout: TreeLayout, zoom: number, lines: Lines): void {
  const { spots, rows } = layout
  const family = spots.filter(({ child, row }) => child < 0 && row <= 0)
  const boxes = family.map((spot) => placed(layout, spot, zoom))
  const partners = boxes.filter(({ row }, at) => at > 0 && row === 0)
  const kids = boxes.filter(({ row }) => row < 0)
  const [focus] = boxes
  const rise = (partner: number) => -faceMiddle(focus) + Math.max(0, partner) * NEXT_COUPLE
  for (const [at, { x }] of partners.entries()) lines.add('couple', 0, -rise(at), x, -rise(at))
  if (kids.length === 0) return
  const ofPartner = spots
    .slice(-kids.length)
    .map(({ mark }) => (mark as TreeMark & { partner: number }).partner)
  const groups = [...new Set(ofPartner)]
  const hang = rows.get(0)!.hang > 0 ? focus.hang : 0
  const top = faceMiddle(kids[0]) - kids[0].face / 2
  const below = top - hang
  // Between the focus and the first partner, and between two partners, there is a drop.
  const drop = (partner: number) =>
    partner < 0 ? 0 : partners[partner].x - partners[partner].width / 2 - 4
  for (const [order, partner] of groups.entries()) {
    const from = drop(partner)
    const bus = hang + (below * (order + 1)) / (groups.length + 1)
    const xs = [from, ...kids.filter((_, at) => ofPartner[at] === partner).map(({ x }) => x)]
    lines.add('descent', from, partner < 0 ? 0 : -rise(partner), from, bus)
    lines.add('descent', Math.min(...xs), bus, Math.max(...xs), bus)
    for (const [at, { x }] of kids.entries()) {
      if (ofPartner[at] === partner) lines.add('descent', x, bus, x, top)
    }
  }
}

class Lines {
  readonly paths: TreeSight['lines'] = { descent: '', couple: '', gap: '' }

  constructor(private readonly box: TreeBox) {}

  add(kind: keyof TreeSight['lines'], x1: number, y1: number, x2: number, y2: number): void {
    const { left, right, top, bottom } = this.box
    if (Math.max(x1, x2) < left || Math.min(x1, x2) > right) return
    if (Math.max(y1, y2) < top || Math.min(y1, y2) > bottom) return
    // Half a pixel in: a hairline then covers one row of pixels and not two. What goes far
    // beyond the box is cut at it, because a browser draws no line of a million pixels.
    const at = (value: number, from: number, to: number) =>
      Math.round(Math.min(to + 9, Math.max(from - 9, value))) + 0.5
    this.paths[kind] +=
      `M${at(x1, left, right)} ${at(y1, top, bottom)}` +
      `L${at(x2, left, right)} ${at(y2, top, bottom)}`
  }
}

/** What a card covers, with what hangs from it. */
export function boxAround({ x, y, width, height, hang }: PlacedMark): TreeBox {
  return { left: x - width / 2, right: x + width / 2, top: y - height, bottom: y + hang }
}

function isSeen({ x, y, width, height, hang }: PlacedMark, box: TreeBox): boolean {
  return (
    x - width / 2 <= box.right &&
    x + width / 2 >= box.left &&
    y - height <= box.bottom &&
    y + hang >= box.top
  )
}

const isSomebody = ({ kind }: TreeMark) => kind === 'person' || kind === 'reference'

/** Whoever is nearest to a point, dots and references too; the cards of a row are alike. */
export function nearestPerson(
  layout: TreeLayout,
  zoom: number,
  at: { x: number; y: number }
): { spot: TreeSpot; distance: number } | null {
  const alike = new Map<number, PlacedMark>()
  let nearest: { spot: TreeSpot; distance: number } | null = null
  for (const spot of layout.spots) {
    if (!isSomebody(spot.mark)) continue
    const kind = spot.row * 2 + (spot.mark.kind === 'person' ? 0 : 1)
    let one = alike.get(kind)
    if (one === undefined) {
      one = placed(layout, spot, zoom)
      // The focus is larger than whoever is beside it.
      if (spot !== layout.spots[0]) alike.set(kind, one)
    }
    const across = Math.max(0, Math.abs(at.x - spot.x * zoom) - one.width / 2)
    const down = Math.max(0, one.y - one.height - at.y, at.y - one.y)
    const distance = Math.hypot(across, down)
    if (nearest === null || distance < nearest.distance) nearest = { spot, distance }
  }
  return nearest
}

/** Whether it is a button: what goes on farther up is one only at the size of a finger. */
export function isPressable({ mark, size }: PlacedMark): boolean {
  if (mark.kind === 'more') return size === 'full' || size === 'small'
  return isSomebody(mark)
}
