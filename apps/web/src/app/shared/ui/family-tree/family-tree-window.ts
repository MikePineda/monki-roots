import {
  FULL_STEP,
  LEAST_STEP,
  nearestMark,
  treeLayout,
  type TreeBox,
  type TreeLayout,
  type TreeScale,
} from './family-tree-layout'
import type { TreeDrawing } from './family-tree-marks'

export interface TreePoint {
  x: number
  y: number
}

export interface TreeStage {
  width: number
  height: number
}

/** How large the drawing is, and where the foot of the focus is on the stage. */
export interface TreeWindow extends TreePoint {
  /** `TreeScale.leaf`. */
  leaf: number
}

/** What fits the whole drawing in the stage. */
export interface TreeFit {
  leaf: number
  /** How many times the leaf the nearest cards may take. */
  taper: number
  /** `TreeScale.named`. */
  named: number
  /** `TreeScale.beside`. */
  beside: boolean
  /** `TreeScale.spread` of the whole drawing. */
  spread: number
  /** False for a drawing so tall that no size shows all of it. */
  isWhole: boolean
}

/** Sizes that the cards near the focus can have, the largest first. */
const CAPS = [FULL_STEP, 128, 104, 84, 60, 48, 40]
const NAMED_CAPS = 60
/** So small that the farthest of seven generations have no room, and the nearer ones do. */
const SMALLEST_LEAF = 1.2
/** For the farthest when partners or children are wider than the stage by themselves. */
const WITH_A_LARGE_FAMILY = 40
const MARGIN = 10
const SEARCH_STEPS = 9
/** What a generation says at each size; one that is asked for and not drawn is worse than any. */
const SAYS = { full: 3, small: 2.3, mini: 1, dot: 0.2, hidden: -5 }
/** What says how many generations have no room, at the top of the stage. */
const NOTE = 24
const MOST_SPREAD = 3
const MOST_NAMED = 3
/** From here on a stage is wide, and what it lacks is height. */
const WIDE = 800
const STEP_BACK = 1.15
/** The part of the stage that the drawing cannot leave empty. */
const KEPT = 0.3

export function scaleOf(leaf: number, fit: TreeFit, stage: TreeStage, text: number): TreeScale {
  return {
    ...{ leaf, text, width: stage.width, named: fit.named },
    // From nearer there is no whole tree to fit, and each card has its usual shape.
    beside: fit.beside && leaf <= fit.leaf,
    // Large cards fill the stage by themselves.
    spread: 1 + (fit.spread - 1) * Math.min(1, fit.leaf / leaf) ** 2,
    cap: Math.min(FULL_STEP * text, Math.max(leaf, leaf * fit.taper)),
  }
}

/**
 * The sizes that say most with everything in sight: how large the nearest cards may be, how
 * many generations keep a name when the rest is small, and as much for the farthest as fits.
 */
export function treeFit(drawing: TreeDrawing, stage: TreeStage, text: number): TreeFit {
  const [width, height] = [stage.width - 2 * MARGIN, stage.height - 2 * MARGIN]
  const isOpened = drawing.ancestors.some(
    ({ kind, generation }) => kind === 'person' && generation > drawing.generations
  )
  // An opened branch is there to be read, also when that takes more than the stage.
  const smallest = isOpened ? LEAST_STEP : SMALLEST_LEAF
  const beside = stage.width >= WIDE * text
  const at = (leaf: number, cap: number, named: number) =>
    treeLayout(drawing, { ...{ leaf, cap, text, width: stage.width, spread: 1, named, beside } })
  const largest = (cap: number, tall: number, named = 0): number | null => {
    const fits = (leaf: number) => {
      const { box, hidden } = at(leaf, cap, named)
      const note = hidden > 0 ? NOTE * text : 0
      return box.right - box.left <= width && box.bottom - box.top + note <= tall
    }
    if (!fits(smallest)) return null
    if (fits(cap)) return cap
    let [low, high] = [smallest, cap]
    for (let step = 0; step < SEARCH_STEPS; step++) {
      const middle = Math.sqrt(low * high)
      if (fits(middle)) low = middle
      else high = middle
    }
    return low
  }
  let best: { fit: TreeFit; says: number } | null = null
  for (const size of CAPS) {
    const most = size > NAMED_CAPS ? 0 : Math.min(MOST_NAMED, drawing.generations)
    for (let named = most; named >= 0; named--) {
      const cap = size * text
      const leaf = largest(cap, height, named)
      if (leaf === null) continue
      const says = saidBy(at(leaf, cap, named)) + leaf / 1000
      if (best !== null && says <= best.says) continue
      best = { says, fit: { leaf, taper: cap / leaf, isWhole: true, spread: 1, named, beside } }
    }
  }
  if (best !== null) return { ...best.fit, spread: spreadOf(drawing, best.fit, stage, text) }
  // Too tall, as an opened line is: as wide as the stage, and the rest is up there.
  const cap = 96 * text
  const leaf = Math.max(LEAST_STEP, largest(cap, Infinity) ?? WITH_A_LARGE_FAMILY * text)
  return { leaf, taper: cap / leaf, isWhole: false, spread: 1, named: 0, beside: false }
}

function saidBy({ marks, hidden }: TreeLayout): number {
  const sizes = new Map(
    marks.filter(({ row, mark }) => row > 0 && mark.kind === 'person').map((one) => [one.row, one])
  )
  return [...sizes.values()].reduce((sum, { size }) => sum + SAYS[size], hidden * SAYS.hidden)
}

/** A wide stage has room between the branches. */
function spreadOf(drawing: TreeDrawing, fit: TreeFit, stage: TreeStage, text: number): number {
  const width = (spread: number) => {
    const scale = scaleOf(fit.leaf, { ...fit, spread }, stage, text)
    const { box } = treeLayout(drawing, scale)
    return box.right - box.left
  }
  const room = (stage.width - 2 * MARGIN) / width(1)
  const spread = Math.min(MOST_SPREAD, Math.max(1, room))
  return width(spread) <= stage.width - 2 * MARGIN ? spread : 1
}

export function largestLeaf(text: number): number {
  return FULL_STEP * text
}

/** The smallest one: the whole drawing, or a small mark for each of the farthest. */
export function smallestLeaf(fit: TreeFit): number {
  return fit.isWhole ? fit.leaf : Math.min(fit.leaf, 12)
}

/** No larger than shows the parents of the focus beside each other: alone it is no tree. */
export function leafWithParents(
  leaf: number,
  fit: TreeFit,
  stage: TreeStage,
  layoutAt: (leaf: number) => TreeLayout
): number {
  const isSeen = (size: number) => {
    const parents = layoutAt(size).marks.filter(({ row }) => row === 1)
    const reach = Math.max(0, ...parents.map(({ x, width }) => Math.abs(x) + width / 2))
    return reach <= stage.width / 2 - 2
  }
  let size = leaf
  while (size > fit.leaf && !isSeen(size)) size = Math.max(fit.leaf, size / STEP_BACK)
  return size
}

/** In the middle of the stage; what does not fit starts at the focus. */
export function resting(leaf: number, { box, hidden }: TreeLayout, stage: TreeStage): TreeWindow {
  const note = hidden > 0 ? NOTE : 0
  const [width, height] = [box.right - box.left, box.bottom - box.top]
  const x = width <= stage.width ? (stage.width - box.left - box.right) / 2 : stage.width / 2
  const y =
    height + note <= stage.height
      ? (stage.height + note - box.top - box.bottom) / 2
      : stage.height - MARGIN - Math.min(box.bottom, stage.height * 0.35)
  return { leaf, x, y }
}

export function moved(window: TreeWindow, by: TreePoint): TreeWindow {
  return { ...window, x: window.x + by.x, y: window.y + by.y }
}

/** Some of the drawing always stays on the stage. */
export function keptIn(window: TreeWindow, box: TreeBox, stage: TreeStage): TreeWindow {
  const kept = (at: number, from: number, to: number, length: number) =>
    Math.min(length * (1 - KEPT) - from, Math.max(length * KEPT - to, at))
  return {
    leaf: window.leaf,
    x: kept(window.x, box.left, box.right, stage.width),
    y: kept(window.y, box.top, box.bottom, stage.height),
  }
}

/**
 * Another size around a point of the stage. The generations do not all grow alike, so what
 * stays under the finger is the card nearest to it.
 */
export function zoomedAround(
  at: TreePoint,
  window: TreeWindow,
  before: TreeLayout,
  after: TreeLayout,
  leaf: number
): TreeWindow {
  const nearest = nearestMark(before, { x: at.x - window.x, y: at.y - window.y }).mark
  const same = after.marks.find((one) => one.mark.id === nearest.mark.id)
  // Without room for its generation there is still the focus.
  const [mark, now] = same ? [nearest, same] : [before.marks[0], after.marks[0]]
  const ratio = leaf / window.leaf
  const from = (point: number, origin: number, old: number, next: number) =>
    point - next - (point - origin - old) * ratio
  return { leaf, x: from(at.x, window.x, mark.x, now.x), y: from(at.y, window.y, mark.y, now.y) }
}

/** The least move that brings a part of the drawing into the stage, its foot before its head. */
export function showing(window: TreeWindow, part: TreeBox, stage: TreeStage): TreeWindow {
  const along = (at: number, from: number, to: number, length: number) => {
    if (at + from >= MARGIN && at + to <= length - MARGIN) return at
    if (to - from > length - 2 * MARGIN) return length - MARGIN - to
    return at + from < MARGIN ? MARGIN - from : length - MARGIN - to
  }
  return {
    leaf: window.leaf,
    x: along(window.x, part.left, part.right, stage.width),
    y: along(window.y, part.top, part.bottom, stage.height),
  }
}
