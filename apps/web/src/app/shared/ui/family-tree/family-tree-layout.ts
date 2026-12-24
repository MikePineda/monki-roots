import type { TreeDrawing, TreeMark } from './family-tree-marks'

/** The whole card, a portrait with a short name, or only the portrait. */
export type TreeCardSize = 'full' | 'small' | 'mini'

/** Room for a card across, in pixels at the normal size of text. */
export const FULL_STEP = 164
const FULL_FROM = 150
export const SMALL_FROM = 62
const FULL_GUTTER = 16
const SMALL_GUTTER = 8
const SMALL_WIDEST = 92
const NAMED_STEP = SMALL_WIDEST + SMALL_GUTTER
const MINI_WIDEST = 40
const MINI_SHARE = 0.78

/** Of the text of a card, in pixels at the normal size of text. */
const NAME_LINE = 21
const LINE = 18
/** A little more than the letters take, so that a real name never needs one line more. */
const NAME_LETTER = 7.5
const CAPTION_LETTER = 7.6
/** These do not grow with the text. */
const FULL_PADDING = 18
const SMALL_PADDING = 10
const FULL_FACE = 88
const SMALL_FACE = 54
const ACTION = 44
const TARGET = 44

const GAP = { least: 12, most: 44, share: 0.45 }
/** How far above the foot of the cards the line of a couple is. */
const COUPLE = { most: 26, share: 0.35 }
/** A line goes behind the card and ends before its foot, so that it does not come out below. */
const BEHIND = 2
/** Between the lines of a focus with several partners. */
const NEXT_COUPLE = 9

/** How large everything is. */
export interface TreeScale {
  /** Room across for each of the farthest ancestors. */
  leaf: number
  /** The most that a card nearer to the focus takes. */
  cap: number
  /** How much larger than normal the reader has the text. */
  text: number
  /** Of the stage: the family of the focus tries to fit in it. */
  width: number
  /** How many of the nearest generations have a card with a name, however small the rest is. */
  named: number
  /** How many times farther apart the ancestors stand than their cards need, on a wide stage. */
  spread: number
}

/** Where a mark is: the middle of its foot, from the middle of the foot of the focus. */
export interface PlacedMark {
  mark: TreeMark
  /** 0 for the focus and the partners, up from there, -1 for the children. */
  row: number
  x: number
  y: number
  width: number
  height: number
  size: TreeCardSize
}

export interface TreeBox {
  left: number
  top: number
  right: number
  bottom: number
}

/** From a parent to a child, between two parents, or to a gap. */
export interface TreeLine {
  kind: 'descent' | 'couple' | 'gap'
  /** `M` and `L` of an SVG path. */
  path: string
  box: TreeBox
}

export interface TreeLayout {
  /** The ancestors in their order, then the partners, then the children. */
  marks: PlacedMark[]
  lines: TreeLine[]
  box: TreeBox
}

/**
 * Where everything goes. The ancestors make a tidy tree: a child stands under the middle of
 * the parents, and two branches are as close as their nearest cards allow at any height. A
 * generation has cards of one size, larger the nearer it is, so a drawing of seven of them
 * is still one of people. A line of any depth takes no recursion.
 */
export function treeLayout(drawing: TreeDrawing, scale: TreeScale): TreeLayout {
  const { ancestors, partners, children, generations } = drawing
  const usual = (row: number) => stepOf(row, generations, scale)
  const step = (row: number) =>
    row > 0 && row <= scale.named ? Math.max(usual(row), NAMED_STEP * scale.text) : usual(row)
  const across = ancestorsAcross(drawing, (row) => step(row) * scale.spread)
  const marks: PlacedMark[] = ancestors.map((mark, at) => {
    const size = at === 0 ? 'full' : sizeOf(step(mark.generation), scale)
    const room = at === 0 ? FULL_STEP * scale.text : step(mark.generation)
    return placed(mark, mark.generation, across[at], room, size, scale, at === 0)
  })

  const family = familyStep(partners.length + 1, SMALL_FROM + SMALL_GUTTER, scale)
  let next = (FULL_STEP * scale.text + family) / 2
  const drops: number[] = []
  for (const partner of partners) {
    marks.push(placed(partner, 0, next, family, sizeOf(family, scale), scale))
    drops.push(next - family / 2)
    next += family
  }
  const kid = familyStep(children.length, 30, scale)
  const middle = drops.length === 0 ? 0 : (drops[0] + drops[drops.length - 1]) / 2
  for (const [at, child] of children.entries()) {
    const x = middle + (at - (children.length - 1) / 2) * kid
    marks.push(placed(child, -1, x, kid, sizeOf(kid, scale), scale))
  }

  const feet = setFeet(marks, (row) =>
    gapOf(row === 0 ? FULL_STEP * scale.text : row < 0 ? kid : usual(row), scale)
  )
  const lines = [
    ...ancestorLines(drawing, marks, step, scale),
    ...familyLines(drawing, marks, drops, feet, scale),
  ]
  return { marks, lines, box: boxOf(marks) }
}

/** The room of a card in a generation: what it would have in a full tree, up to the cap. */
function stepOf(row: number, generations: number, { leaf, cap }: TreeScale): number {
  return Math.max(leaf, Math.min(cap, leaf * 2 ** Math.max(0, generations - row)))
}

/** The family of the focus does not get smaller with the ancestors, only when it is large. */
function familyStep(count: number, least: number, { cap, text, width }: TreeScale): number {
  const full = FULL_STEP * text
  const fitting = (width - 2 * SMALL_GUTTER) / Math.max(1, count)
  return Math.min(full, Math.max(cap, least * text, fitting))
}

function sizeOf(step: number, { text }: TreeScale): TreeCardSize {
  return step >= FULL_FROM * text ? 'full' : step >= SMALL_FROM * text ? 'small' : 'mini'
}

function gapOf(step: number, { text }: TreeScale): number {
  return Math.min(GAP.most * text, Math.max(GAP.least, step * GAP.share))
}

function placed(
  mark: TreeMark,
  row: number,
  x: number,
  step: number,
  size: TreeCardSize,
  { text }: TreeScale,
  isFocus = false
): PlacedMark {
  const width =
    size === 'full'
      ? step - FULL_GUTTER
      : size === 'small'
        ? Math.min(step - SMALL_GUTTER, SMALL_WIDEST * text)
        : Math.min(Math.max(2, step * MINI_SHARE), MINI_WIDEST)
  return { mark, row, x, y: 0, width, size, height: heightOf(mark, size, width, text, isFocus) }
}

function heightOf(
  mark: TreeMark,
  size: TreeCardSize,
  width: number,
  text: number,
  isFocus: boolean
): number {
  if (size === 'mini') return width * 1.25
  if (size === 'small') {
    const face = mark.portrait === undefined ? 0 : SMALL_FACE
    const lines = mark.kind === 'unknown' || mark.kind === 'end' ? 2 : 1
    return Math.max(TARGET, SMALL_PADDING + face + lines * LINE * text)
  }
  const letters = Math.floor((width - FULL_PADDING) / (NAME_LETTER * text))
  const lines = mark.lines.length + (isFocus ? 1 : 0)
  return Math.max(
    TARGET,
    FULL_PADDING +
      (mark.portrait === undefined ? 0 : FULL_FACE) +
      (linesOf(mark.name, letters) * NAME_LINE + lines * LINE) * text +
      (mark.actions?.length ?? 0) * ACTION
  )
}

/** Lines that a text takes when its words wrap whole. */
export function linesOf(text: string, letters: number): number {
  let [lines, used] = [1, 0]
  for (const word of text.split(/\s+/)) {
    const needed = used === 0 ? word.length : used + 1 + word.length
    if (needed <= letters) used = needed
    else {
      // A word longer than the card breaks.
      if (used > 0) lines++
      lines += Math.max(0, Math.ceil(word.length / letters) - 1)
      used = word.length % letters || Math.min(word.length, letters)
    }
  }
  return lines
}

/** The first of the short names that fits in one line of a small card. */
export function fittingName(names: readonly string[], width: number, text: number): string {
  const letters = (width - 4) / (CAPTION_LETTER * text)
  return names.find((name) => name.length <= letters) ?? names.at(-1) ?? ''
}

/** From the middle of the focus, for each ancestor. */
function ancestorsAcross({ ancestors }: TreeDrawing, step: (row: number) => number): Float64Array {
  const parents: number[][] = ancestors.map(() => [])
  for (const [at, { child }] of ancestors.entries()) if (child >= 0) parents[child].push(at)

  // From the farthest to the focus: the edges of each branch, from the mark up, seen from
  // the mark, and how far each parent is from it.
  const shift = new Float64Array(ancestors.length)
  const edges: { left: number[]; right: number[] }[] = ancestors.map(() => ({
    left: [],
    right: [],
  }))
  for (let at = ancestors.length - 1; at >= 0; at--) {
    const [father, mother] = parents[at]
    if (father === undefined) {
      edges[at] = { left: [0], right: [0] }
      continue
    }
    if (mother === undefined) {
      edges[at] = edges[father]
      edges[at].left.unshift(0)
      edges[at].right.unshift(0)
      continue
    }
    const [one, other] = [edges[father], edges[mother]]
    const row = ancestors[father].generation
    let apart = 0
    for (let up = 0; up < Math.min(one.left.length, other.left.length); up++) {
      apart = Math.max(apart, one.right[up] - other.left[up] + step(row + up))
    }
    shift[father] = -apart / 2
    shift[mother] = apart / 2
    const height = Math.max(one.left.length, other.left.length)
    const joined = { left: [0], right: [0] }
    for (let up = 0; up < height; up++) {
      const isLeft = up < one.left.length
      const isRight = up < other.left.length
      joined.left.push(isLeft ? one.left[up] - apart / 2 : other.left[up] + apart / 2)
      joined.right.push(isRight ? other.right[up] + apart / 2 : one.right[up] - apart / 2)
    }
    edges[at] = joined
  }

  const across = new Float64Array(ancestors.length)
  for (let at = 1; at < ancestors.length; at++) {
    across[at] = across[ancestors[at].child] + shift[at]
  }
  return across
}

/** Stands each row on the one below it. Gives the foot and the head of the row of the focus. */
function setFeet(marks: PlacedMark[], gap: (row: number) => number): Feet {
  const heights = new Map<number, number>()
  for (const { row, height } of marks) heights.set(row, Math.max(heights.get(row) ?? 0, height))
  const feet = new Map([[0, 0]])
  let foot = 0
  for (let row = 1; heights.has(row); row++) {
    foot -= heights.get(row - 1)! + gap(row)
    feet.set(row, foot)
  }
  const below = gap(0)
  feet.set(-1, below + (heights.get(-1) ?? 0))
  for (const mark of marks) mark.y = feet.get(mark.row) ?? 0
  return { below }
}

interface Feet {
  /** Between the focus and the children. */
  below: number
}

function coupleRise(height: number, { text }: TreeScale): number {
  return Math.min(COUPLE.most * text, height * COUPLE.share)
}

function ancestorLines(
  { ancestors }: TreeDrawing,
  marks: readonly PlacedMark[],
  step: (row: number) => number,
  scale: TreeScale
): TreeLine[] {
  const lines: TreeLine[] = []
  for (let at = 1; at < ancestors.length; at++) {
    const { child, kind, generation } = ancestors[at]
    const [one, below] = [marks[at], marks[child]]
    if (kind === 'end' || kind === 'more') {
      lines.push(
        line(kind === 'end' ? 'gap' : 'descent', one.x, one.y - BEHIND, below.x, below.y - BEHIND)
      )
      continue
    }
    const other = marks[at + 1]
    if (ancestors[at + 1]?.child !== child) continue
    const least = sizeOf(step(generation), scale) === 'mini' ? one.height : TARGET
    const y = one.y - coupleRise(least, scale)
    const isKnown = one.mark.kind === 'person' && other.mark.kind === 'person'
    lines.push(line(isKnown ? 'couple' : 'gap', one.x, y, other.x, y))
    lines.push(line('descent', below.x, y, below.x, below.y - BEHIND))
    at++
  }
  return lines
}

function familyLines(
  { ancestors, partners, children }: TreeDrawing,
  marks: readonly PlacedMark[],
  drops: readonly number[],
  { below }: Feet,
  scale: TreeScale
): TreeLine[] {
  const lines: TreeLine[] = []
  const rise = (partner: number) => coupleRise(TARGET, scale) + Math.max(0, partner) * NEXT_COUPLE
  for (const [at] of partners.entries()) {
    lines.push(line('couple', 0, -rise(at), marks[ancestors.length + at].x, -rise(at)))
  }
  const groups = [...new Set(children.map(({ partner }) => partner))]
  for (const [order, partner] of groups.entries()) {
    const from = partner < 0 ? 0 : drops[partner]
    const bus = (below * (order + 1)) / (groups.length + 1)
    const kids = marks
      .slice(ancestors.length + partners.length)
      .filter((_, at) => children[at].partner === partner)
    const xs = [from, ...kids.map(({ x }) => x)]
    lines.push(line('descent', from, partner < 0 ? 0 : -rise(partner), from, bus))
    lines.push(line('descent', Math.min(...xs), bus, Math.max(...xs), bus))
    for (const { x, y } of kids) lines.push(line('descent', x, bus, x, y - BEHIND))
  }
  return lines
}

function line(kind: TreeLine['kind'], x1: number, y1: number, x2: number, y2: number): TreeLine {
  // Half a pixel in: a hairline then covers one row of pixels and not two.
  const [ax, ay, bx, by] = [x1, y1, x2, y2].map((value) => Math.round(value) + 0.5)
  return {
    kind,
    path: `M${ax} ${ay}L${bx} ${by}`,
    box: {
      ...{ left: Math.min(x1, x2), right: Math.max(x1, x2) },
      ...{ top: Math.min(y1, y2), bottom: Math.max(y1, y2) },
    },
  }
}

function boxOf(marks: readonly PlacedMark[]): TreeBox {
  const box = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity }
  for (const { x, y, width, height } of marks) {
    box.left = Math.min(box.left, x - width / 2)
    box.right = Math.max(box.right, x + width / 2)
    box.top = Math.min(box.top, y - height)
    box.bottom = Math.max(box.bottom, y)
  }
  return box
}

const touches = (a: TreeBox, b: TreeBox) =>
  a.left <= b.right && a.right >= b.left && a.top <= b.bottom && a.bottom >= b.top

/** What has to be in the page while that part of the drawing is in sight. */
export function inSight({ marks, lines }: TreeLayout, box: TreeBox): Omit<TreeLayout, 'box'> {
  return {
    marks: marks.filter(({ x, y, width, height }) =>
      touches({ left: x - width / 2, right: x + width / 2, top: y - height, bottom: y }, box)
    ),
    lines: lines.filter((one) => touches(one.box, box)),
  }
}

/** The mark nearest to a point of the drawing, and how far its edge is from it. */
export function nearestMark(
  { marks }: Pick<TreeLayout, 'marks'>,
  at: { x: number; y: number }
): { mark: PlacedMark; distance: number } {
  let nearest = { mark: marks[0], distance: Infinity }
  for (const mark of marks) {
    const across = Math.max(0, Math.abs(at.x - mark.x) - mark.width / 2)
    const down = Math.max(0, mark.y - mark.height - at.y, at.y - mark.y)
    const distance = Math.hypot(across, down)
    if (distance < nearest.distance) nearest = { mark, distance }
  }
  return nearest
}
