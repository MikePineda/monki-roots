/** A rectangle in the pixels of the window. */
export interface Box {
  left: number
  top: number
  width: number
  height: number
}

export interface TourSpace {
  /** The window, and what the notch and the home bar of a phone keep of it from a card. */
  view: { width: number; height: number; safeTop?: number; safeFoot?: number }
  /** What the step is about, wherever it is; `null` when it is not in the page. */
  piece: Box | null
  /** How large the card is when nothing of it scrolls. */
  card: { width: number; height: number }
  /** What the bars of the frame keep of the window over a piece that scrolls under them. */
  clear: { top: number; foot: number }
}

export interface TourPlace {
  /** What stays lit; `null` when there is nothing to point at. */
  lit: Box | null
  /** Its height is less than was asked for when the window is too small: then it scrolls. */
  card: { left: number; top: number; height: number }
}

/** The ring: a lit piece keeps this from the edge of the window. The paper outside it may leave. */
export const RING = 3
/** From the lit piece to the card: the ring, and air. */
export const GAP = 16
/** From the card to the edge of the window. */
export const EDGE = 12
/** A piece is cut no shorter than this, and one that is smaller is not cut at all. */
export const LEAST_LIT = 160
/** A card that gets this much of its height scrolls a little rather than hide half of a bar. */
const ENOUGH = 0.75
/** Less than this in sight says nothing about a piece. */
const LEAST_SEEN = 24

type Side = 'below' | 'above' | 'right' | 'left'

/**
 * Where the lit piece and the card of a step stand: the card beside the piece, never over it
 * and always whole in the window. Beside a tall piece it goes to its side first, else under
 * it. Where both do not fit, a large piece is lit as far as the card leaves it; where that is
 * too little, the card is made shorter and scrolls. A low bar is not cut across, because the
 * step is about all that is in it: there the card gives way first.
 */
export function placeTour({ view, piece, card, clear }: TourSpace): TourPlace {
  const seen = piece && inSight(piece, view, clear)
  if (seen === null) return alone(view, card)
  const sides: Side[] =
    seen.height > seen.width || seen.height > card.height
      ? ['right', 'left', 'below', 'above']
      : ['below', 'above', 'right', 'left']
  const room = (side: Side) => roomAt(side, seen, view)
  const need = (side: Side) => (isUpright(side) ? card.height : card.width)

  const free = sides.find((side) => room(side) >= need(side) && fitsAcross(side, view, card))
  if (free) return { lit: seen, card: standing(free, seen, view, card) }

  const over = room('above') >= room('below') ? 'above' : 'below'
  if (seen.height < LEAST_LIT && seen.width > card.width && room(over) >= ENOUGH * card.height) {
    return { lit: seen, card: standing(over, seen, view, { ...card, height: room(over) }) }
  }

  // The piece gives what the card lacks, on the side that leaves the most of it.
  const cuts = sides
    .filter((side) => fitsAcross(side, view, card))
    .map((side) => ({ side, lit: cut(side, seen, need(side) - room(side)) }))
    .filter(({ side, lit }) => {
      const [left, whole] = isUpright(side) ? [lit.height, seen.height] : [lit.width, seen.width]
      return left >= Math.min(whole, LEAST_LIT)
    })
    .sort((a, b) => worth(b) - worth(a))
  if (cuts.length > 0) {
    const [{ side, lit }] = cuts
    return { lit, card: standing(side, lit, view, card) }
  }

  // Both give: the piece down to the least that says something, and the card scrolls.
  const side = room('below') + seen.height >= room('above') + seen.height ? 'below' : 'above'
  const lit = cut(side, seen, Math.max(0, seen.height - LEAST_LIT))
  const height = Math.min(card.height, roomAt(side, lit, view))
  if (height < LEAST_LIT) return alone(view, card)
  return { lit, card: standing(side, lit, view, { ...card, height }) }
}

const topEdge = ({ safeTop = 0 }: TourSpace['view']) => EDGE + safeTop
const footEdge = ({ height, safeFoot = 0 }: TourSpace['view']) => height - EDGE - safeFoot
const isUpright = (side: Side) => side === 'below' || side === 'above'
/** A piece says what it is where it begins: what is left of its end counts for half. */
const worth = ({ side, lit }: { side: Side; lit: Box }) =>
  lit.width * lit.height * (side === 'above' || side === 'left' ? 0.5 : 1)
const between = (value: number, least: number, most: number) =>
  Math.max(least, Math.min(value, most))

/** The part of a piece that can be lit: in the window with its ring, and clear of the bars. */
function inSight(piece: Box, view: TourSpace['view'], clear: TourSpace['clear']): Box | null {
  const left = Math.max(piece.left, RING)
  const top = Math.max(piece.top, RING, clear.top)
  const right = Math.min(piece.left + piece.width, view.width - RING)
  const foot = Math.min(piece.top + piece.height, view.height - Math.max(RING, clear.foot))
  const seen = { left, top, width: right - left, height: foot - top }
  return seen.width < LEAST_SEEN || seen.height < LEAST_SEEN ? null : seen
}

function roomAt(side: Side, lit: Box, view: TourSpace['view']): number {
  switch (side) {
    case 'below':
      return footEdge(view) - GAP - (lit.top + lit.height)
    case 'above':
      return lit.top - GAP - topEdge(view)
    case 'right':
      return view.width - EDGE - GAP - (lit.left + lit.width)
    case 'left':
      return lit.left - GAP - EDGE
  }
}

/** Whether the other measure of the card has the whole window to itself. */
function fitsAcross(side: Side, view: TourSpace['view'], card: TourSpace['card']): boolean {
  return isUpright(side)
    ? card.width <= view.width - 2 * EDGE
    : card.height <= footEdge(view) - topEdge(view)
}

/** The piece without what the card needs of it, on the side where the card stands. */
function cut(side: Side, lit: Box, by: number): Box {
  switch (side) {
    case 'below':
      return { ...lit, height: lit.height - by }
    case 'above':
      return { ...lit, top: lit.top + by, height: lit.height - by }
    case 'right':
      return { ...lit, width: lit.width - by }
    case 'left':
      return { ...lit, left: lit.left + by, width: lit.width - by }
  }
}

function standing(
  side: Side,
  lit: Box,
  view: TourSpace['view'],
  { width, height }: TourSpace['card']
): TourPlace['card'] {
  const across = between(lit.left + (lit.width - width) / 2, EDGE, view.width - EDGE - width)
  const along = between(lit.top + (lit.height - height) / 2, topEdge(view), footEdge(view) - height)
  switch (side) {
    case 'below':
      return { left: across, top: lit.top + lit.height + GAP, height }
    case 'above':
      return { left: across, top: lit.top - GAP - height, height }
    case 'right':
      return { left: lit.left + lit.width + GAP, top: along, height }
    case 'left':
      return { left: lit.left - GAP - width, top: along, height }
  }
}

/** Nothing to point at: the card in the middle. */
function alone(view: TourSpace['view'], card: TourSpace['card']): TourPlace {
  const height = Math.min(card.height, footEdge(view) - topEdge(view))
  return {
    lit: null,
    card: {
      left: (view.width - card.width) / 2,
      top: topEdge(view) + (footEdge(view) - topEdge(view) - height) / 2,
      height,
    },
  }
}
