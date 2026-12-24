import type { TreeBox, TreeLayout } from './family-tree-layout'
import { heightOf, sizeOf, widthOf } from './family-tree-sizes'

/** The name of a generation beside the drawing, in pixels from the foot of the focus. */
export interface RulerMark {
  generation: number
  /** The middle of the text, over the cards of that generation. */
  y: number
}

/** Between two names, in pixels at the normal size of text. */
const APART = 44
/** A name every so many generations, so that a far view has round numbers. */
const EVERY = [1, 2, 5, 10, 20, 50, 100, 200, 500]
/** Of the text itself. */
const LINE = 18

/**
 * The generations above the focus that are in that part of the drawing. Each name stands in
 * the free space over its cards. When the rows are closer than two names, only some have one.
 */
export function rulerMarks(
  { rows, text, spots }: TreeLayout,
  zoom: number,
  box: TreeBox
): RulerMark[] {
  const marks: RulerMark[] = []
  let lowest = Infinity
  // The last row can have only what leads farther up.
  const last = spots.reduce(
    (top, { row, mark }) => (mark.kind === 'more' ? top : Math.max(top, row)),
    0
  )
  for (const [generation, { foot, room, tall, full }] of rows) {
    if (generation < 1 || generation > last) continue
    const [top, bottom] = [(foot - tall * room) * zoom, foot * zoom]
    lowest = Math.min(lowest, bottom - top)
    if (bottom < box.top || top > box.bottom) continue
    const size = sizeOf(room * zoom, text)
    const free = bottom - top - heightOf(size, widthOf(size, room * zoom, text), full, text)
    marks.push({ generation, y: Math.round(top + Math.max(LINE * text, free) / 2) })
  }
  const every = EVERY.find((step) => step * lowest >= APART * text) ?? EVERY.at(-1)!
  return marks.filter(({ generation }) => generation % every === 0)
}
