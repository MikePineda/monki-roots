import type { TreeBox, TreeLayout, TreeRow } from './family-tree-layout'
import { heightOf, sizeOf, widthOf } from './family-tree-sizes'

/** The name of a generation beside the drawing, in pixels from the foot of the focus. */
export interface RulerMark {
  generation: number
  /** The middle of the text, over the cards of that generation. */
  y: number
}

/** Between two names, in pixels at the normal size of text. */
const APART = 44
/** The generations that have a name first, so that a far view has round numbers. */
const EVERY = [500, 200, 100, 50, 20, 10, 5, 2, 1]
/** Of the text itself. */
const LINE = 18

/**
 * The generations above the focus that are in that part of the drawing. Each name stands in
 * the free space over its cards. Where the rows are closer than two names the round ones have
 * theirs: a drawing can have large rows below and very low ones above.
 */
export function rulerMarks(
  { rows, text, spots }: TreeLayout,
  zoom: number,
  box: TreeBox
): RulerMark[] {
  // The last row can have only what leads farther up.
  const last = spots.reduce(
    (top, { row, mark }) => (mark.kind === 'more' ? top : Math.max(top, row)),
    0
  )
  const kept: RulerMark[] = []
  for (const [at, every] of EVERY.entries()) {
    for (let generation = every; generation <= last; generation += every) {
      // It had its turn.
      if (at > 0 && EVERY.slice(0, at).some((before) => generation % before === 0)) continue
      const y = middleOver(rows.get(generation)!, zoom, text)
      if (kept.every((one) => Math.abs(one.y - y) >= APART * text)) kept.push({ generation, y })
    }
  }
  return kept
    .filter(({ y }) => y >= box.top && y <= box.bottom)
    .sort((a, b) => a.generation - b.generation)
}

/** Of the free space over the cards of a row, or of the first line of the row. */
function middleOver({ foot, room, tall, full }: TreeRow, zoom: number, text: number): number {
  const [top, pixels] = [(foot - tall * room) * zoom, room * zoom]
  const size = sizeOf(pixels, text)
  const free = tall * pixels - heightOf(size, widthOf(size, pixels, text), full, text)
  return Math.round(top + Math.max(LINE * text, free) / 2)
}
