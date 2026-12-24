import {
  FULL_STEP,
  SMALL_FROM,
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
  /** `TreeScale.spread` of the whole drawing. */
  spread: number
  /** False for a drawing so tall that no size shows all of it. */
  isWhole: boolean
}

/** Sizes that the cards near the focus can have, the largest first. */
const CAPS = [FULL_STEP, 128, 96, 72, 56, 40, 28]
const SMALLEST_LEAF = 2.5
const MARGIN = 10
const SEARCH_STEPS = 12
/** A larger card near the focus is worth this much of the farthest ones. */
const WORTH = 0.85
/** A portrait larger than this says no more, until there is room for a name. */
const ENOUGH = 22
const MOST_SPREAD = 3
const MOST_NAMED = 3
const STEP_BACK = 1.15
/** The part of the stage that the drawing cannot leave empty. */
const KEPT = 0.3

export function scaleOf(leaf: number, fit: TreeFit, stage: TreeStage, text: number): TreeScale {
  return {
    ...{ leaf, text, width: stage.width, named: fit.named },
    // Large cards fill the stage by themselves.
    spread: 1 + (fit.spread - 1) * Math.min(1, fit.leaf / leaf) ** 2,
    cap: Math.min(FULL_STEP * text, Math.max(leaf, leaf * fit.taper)),
  }
}

/** The largest sizes with everything in sight: first the farthest cards, then the nearest. */
export function treeFit(drawing: TreeDrawing, stage: TreeStage, text: number): TreeFit {
  const [width, height] = [stage.width - 2 * MARGIN, stage.height - 2 * MARGIN]
  const largest = (cap: number, tall: number, named = 0): number | null => {
    const fits = (leaf: number) => {
      const { box } = treeLayout(drawing, {
        ...{ leaf, cap, text, width: stage.width, spread: 1, named },
      })
      return box.right - box.left <= width && box.bottom - box.top <= tall
    }
    if (!fits(SMALLEST_LEAF)) return null
    if (fits(cap)) return cap
    let [low, high] = [SMALLEST_LEAF, cap]
    for (let step = 0; step < SEARCH_STEPS; step++) {
      const middle = (low + high) / 2
      if (fits(middle)) low = middle
      else high = middle
    }
    return low
  }
  const worth = (leaf: number) => (leaf >= SMALL_FROM * text ? leaf : Math.min(leaf, ENOUGH))
  let best: TreeFit | null = null
  for (const size of CAPS) {
    const cap = size * text
    const leaf = largest(cap, height)
    if (leaf !== null && (best === null || worth(leaf) * WORTH > worth(best.leaf))) {
      best = { leaf, taper: cap / leaf, isWhole: true, spread: 1, named: 0 }
    }
  }
  // Portraits alone say little without a photograph: a few names cost the farthest ones little.
  const names = (found: TreeFit): TreeFit => {
    if (found.leaf * found.taper >= SMALL_FROM * text) return found
    for (let named = Math.min(MOST_NAMED, drawing.generations); named > 0; named--) {
      for (const cap of CAPS.map((size) => size * text)) {
        if (cap > found.leaf * found.taper) continue
        const leaf = largest(cap, height, named)
        if (leaf !== null && worth(leaf) >= worth(found.leaf) * WORTH) {
          return { ...found, leaf, taper: cap / leaf, named }
        }
      }
    }
    return found
  }
  if (best !== null) best = names(best)
  if (best !== null) return { ...best, spread: spreadOf(drawing, best, stage, text) }
  // Too tall, as an opened line is: as wide as the stage, and the rest is up there.
  const cap = 96 * text
  const leaf = largest(cap, Infinity) ?? SMALLEST_LEAF
  return { leaf, taper: cap / leaf, isWhole: false, spread: 1, named: 0 }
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
export function resting(leaf: number, { box }: TreeLayout, stage: TreeStage): TreeWindow {
  const [width, height] = [box.right - box.left, box.bottom - box.top]
  const x = width <= stage.width ? (stage.width - box.left - box.right) / 2 : stage.width / 2
  const y =
    height <= stage.height
      ? (stage.height - box.top - box.bottom) / 2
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
  const { mark } = nearestMark(before, { x: at.x - window.x, y: at.y - window.y })
  const now = after.marks[before.marks.indexOf(mark)]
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
