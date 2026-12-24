import type { TreeAncestor, TreeDrawing, TreeMark } from './family-tree-marks'

/** The whole card, one with a short name, only the portrait, or a dot. */
export type TreeCardSize = 'full' | 'small' | 'mini' | 'dot'

/** Room for a card across, in pixels at the normal size of text. */
export const FULL_STEP = 164
const FULL_FROM = 150
export const SMALL_FROM = 84
/** Below this a portrait is a stain and initials cannot be read: a dot for each person. */
const FRAME_FROM = 34
/** Below this two dots would touch: the generation is not drawn. */
export const LEAST_STEP = 5.75
const FULL_GUTTER = 16
const SMALL_GUTTER = 8
const SMALL_WIDEST = 104
const NAMED_STEP = 96
/** A small card with the words beside the frame: half as tall, for a stage that is wide and low. */
const BESIDE = { step: 148, words: 84, face: 50 }
const MINI = { share: 0.78, widest: 56 }
const DOT = { gap: 1.25, widest: 10 }

/** Of the text of a card, in pixels at the normal size of text. */
const NAME_LINE = 21
const LINE = 18
/** A little more than the letters take, so that a real name never needs one line more. */
const NAME_LETTER = 7.5
const CAPTION_LETTER = 7.6
const YEAR_LETTER = 6.5
/** These do not grow with the text. A frame comes with the room below it. */
const FULL_PADDING = 18
const SMALL_PADDING = 10
const FULL_FACE = 84
const SMALL_FACE = 54
/** The focus has the largest portrait, with the words beside it. */
const FOCUS = { face: 96, tall: 138, around: 28, text: 146, beside: 84 }
const ACTION = 44
const TARGET = 44
const MOST_NAME_LINES = 2

const GAP = { least: 12, most: 40, share: 0.3 }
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
  /** Those have the words beside the frame. */
  beside: boolean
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
  /** The words are beside the frame, not below it. */
  beside: boolean
  /** Below the foot, for what the card offers besides itself. */
  hang: number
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
  /** The farthest generation that is drawn. */
  top: number
  /** Generations of the drawing that do not fit at this size. */
  hidden: number
}

/** An ancestor that is drawn, and where the child is among those that are. */
interface Drawn {
  mark: TreeAncestor
  child: number
}

/**
 * Where everything goes. The ancestors make a tidy tree: a child stands under the middle of
 * the parents, and two branches are as close as their nearest cards allow at any height. A
 * generation has cards of one size and one height, with a portrait or without, larger the
 * nearer it is, so a drawing of many is still one of people. A generation without room for
 * a dot each is left out. A line of any depth takes no recursion.
 */
export function treeLayout(drawing: TreeDrawing, scale: TreeScale): TreeLayout {
  const { partners, children, generations } = drawing
  const usual = (row: number) => stepOf(row, generations, scale)
  const isNamed = (row: number) => row > 0 && row <= scale.named
  const named = (scale.beside ? BESIDE.step : NAMED_STEP) * scale.text
  const step = (row: number) => (isNamed(row) ? Math.max(usual(row), named) : usual(row))
  const sizeAt = (row: number) => sizeOf(step(row), scale)
  const ancestors = drawnAncestors(drawing, (row) => step(row) >= LEAST_STEP, sizeAt)
  const across = ancestorsAcross(ancestors, (row) => step(row) * scale.spread)
  const focusWidth = focusWidthOf(scale, partners.length > 0)
  const marks: PlacedMark[] = ancestors.map(({ mark }, at) =>
    at === 0
      ? placedFocus(mark, focusWidth, scale)
      : placed(
          mark,
          mark.generation,
          across[at],
          step(mark.generation),
          scale,
          scale.beside && isNamed(mark.generation)
        )
  )

  const family = familyStep(partners.length, SMALL_FROM, scale, focusWidth)
  let next = (focusWidth + FULL_GUTTER + family) / 2
  const drops: number[] = []
  for (const partner of partners) {
    marks.push(placed(partner, 0, next, family, scale))
    drops.push(next - family / 2)
    next += family
  }
  const kid = familyStep(children.length, FRAME_FROM, scale)
  const middle = drops.length === 0 ? 0 : (drops[0] + drops[drops.length - 1]) / 2
  for (const [at, child] of children.entries()) {
    marks.push(placed(child, -1, middle + (at - (children.length - 1) / 2) * kid, kid, scale))
  }

  shareHeights(marks)
  const feet = setFeet(marks, (row) =>
    gapOf(row === 0 ? FULL_STEP * scale.text : row < 0 ? kid : usual(row), scale)
  )
  const lines = [
    ...ancestorLines(ancestors, marks, scale),
    ...familyLines(drawing, marks, ancestors.length, drops, feet, scale),
  ]
  const rows = (all: readonly TreeAncestor[]) =>
    all.reduce((top, one) => (one.kind === 'person' ? Math.max(top, one.generation) : top), 0)
  const top = rows(ancestors.map(({ mark }) => mark))
  return { marks, lines, box: boxOf(marks), top, hidden: rows(drawing.ancestors) - top }
}

/** Among dots only persons: a gap is nothing, and so is the way to what is not drawn. */
function drawnAncestors(
  { ancestors }: TreeDrawing,
  hasRoom: (row: number) => boolean,
  sizeAt: (row: number) => TreeCardSize
): Drawn[] {
  const places = new Int32Array(ancestors.length).fill(-1)
  const drawn: Drawn[] = []
  for (const [at, mark] of ancestors.entries()) {
    const { generation, kind } = mark
    if (generation > 0) {
      if (!hasRoom(generation) || places[mark.child] < 0) continue
      if (kind !== 'person' && sizeAt(generation) === 'dot') continue
    }
    places[at] = drawn.push({ mark, child: places[mark.child] ?? -1 }) - 1
  }
  return drawn
}

/** The room of a card in a generation: what it would have in a full tree, up to the cap. */
function stepOf(row: number, generations: number, { leaf, cap }: TreeScale): number {
  return Math.max(leaf, Math.min(cap, leaf * 2 ** Math.max(0, generations - row)))
}

/** The family of the focus does not get smaller with the ancestors, only when it is large. */
function familyStep(
  count: number,
  least: number,
  { cap, text, width }: TreeScale,
  taken = 0
): number {
  const full = FULL_STEP * text
  const fitting = (width - 20 - taken) / Math.max(1, count)
  return Math.min(full, Math.max(least * text, Math.min(cap, fitting)))
}

function sizeOf(step: number, { text }: TreeScale): TreeCardSize {
  if (step >= FULL_FROM * text) return 'full'
  return step >= SMALL_FROM * text ? 'small' : step >= FRAME_FROM ? 'mini' : 'dot'
}

/** Whether it can be pressed: what opens a branch is a button only at the size of a finger. */
export function isPressable({ mark, size }: PlacedMark): boolean {
  if (mark.kind === 'more') return size === 'full' || size === 'small'
  return mark.kind === 'person'
}

function gapOf(step: number, { text }: TreeScale): number {
  return Math.min(GAP.most * text, Math.max(GAP.least, step * GAP.share))
}

/** Beside a partner on a narrow stage the words have less room, and both are in sight. */
function focusWidthOf({ text, width }: TreeScale, hasPartner: boolean): number {
  const usual = FOCUS.face + FOCUS.around + FOCUS.text * text
  const isTight = hasPartner && width < 2 * usual
  const wanted = isTight ? FOCUS.face + FOCUS.around + FOCUS.beside * text : usual
  return Math.min(wanted, Math.max(width - FULL_GUTTER, FOCUS.face * 2))
}

function placedFocus(mark: TreeMark, width: number, { text }: TreeScale): PlacedMark {
  const letters = Math.floor((width - FOCUS.face - FOCUS.around) / (NAME_LETTER * text))
  const words = linesOf(mark.name, letters) * NAME_LINE + (mark.lines.length + 1) * LINE
  const height = Math.max(FOCUS.tall, FULL_PADDING + words * text)
  const [size, beside] = ['full' as const, true]
  return { mark, row: 0, x: 0, y: 0, width, size, height, beside, hang: hangOf(mark) }
}

function placed(
  mark: TreeMark,
  row: number,
  x: number,
  step: number,
  scale: TreeScale,
  isBeside = false
): PlacedMark {
  const size = sizeOf(step, scale)
  const beside = isBeside && size === 'small' && mark.kind === 'person'
  const width = isBeside && size === 'small' ? step - SMALL_GUTTER : widthOf(step, size, scale)
  const hang = size === 'full' ? hangOf(mark) : 0
  return {
    mark,
    row,
    x,
    y: 0,
    width,
    size,
    height: heightOf(mark, size, width, scale, beside),
    beside,
    hang,
  }
}

const hangOf = ({ actions }: TreeMark) => (actions?.length ?? 0) * ACTION

function widthOf(step: number, size: TreeCardSize, { text }: TreeScale): number {
  if (size === 'full') return step - FULL_GUTTER
  if (size === 'small') return Math.min(step - SMALL_GUTTER, SMALL_WIDEST * text)
  if (size === 'mini') return Math.min(step * MINI.share, MINI.widest)
  return Math.min(step - DOT.gap, DOT.widest)
}

/** With room for the frame, whether or not there is a portrait in it. */
function heightOf(
  mark: TreeMark,
  size: TreeCardSize,
  width: number,
  { text }: TreeScale,
  beside: boolean
): number {
  const { kind } = mark
  if (size === 'dot') return width
  if (size === 'mini') return kind === 'more' ? LINE * text : width * 1.25
  if (kind !== 'person') {
    const letters = Math.floor((width - SMALL_PADDING) / (CAPTION_LETTER * text))
    const lines = kind === 'more' && size === 'small' ? 1 : linesOf(mark.name, letters)
    return Math.max(TARGET, SMALL_PADDING + lines * LINE * text)
  }
  if (size === 'small') {
    const words = beside ? BESIDE.words * text : width
    const names = smallName(mark, words, text).lines
    const years = mark.lines.length === 0 ? 0 : linesOf(mark.lines[0], yearLetters(words, text))
    const tall = (names + years) * LINE * text
    return SMALL_PADDING + (beside ? Math.max(BESIDE.face, tall) : SMALL_FACE + tall)
  }
  const letters = Math.floor((width - FULL_PADDING) / (NAME_LETTER * text))
  const words = linesOf(mark.name, letters) * NAME_LINE + mark.lines.length * LINE
  return FULL_PADDING + FULL_FACE + words * text
}

const yearLetters = (width: number, text: number) => Math.floor((width - 4) / (YEAR_LETTER * text))

/** Persons of a generation are all as tall as the tallest; so is a gap beside one of them. */
function shareHeights(marks: readonly PlacedMark[]): void {
  const tallest = new Map<number, number>()
  // The focus is larger than its partners.
  const others = marks.slice(1)
  for (const { mark, row, height } of others) {
    if (mark.kind === 'person') tallest.set(row, Math.max(tallest.get(row) ?? 0, height))
  }
  for (const one of others) {
    const { kind } = one.mark
    if (kind === 'person' || kind === 'unknown') one.height = tallest.get(one.row) ?? one.height
  }
}

/** The room for the words of a small card. */
export function wordsOf({ width, beside }: PlacedMark, text: number): number {
  return beside ? BESIDE.words * text : width
}

/** For a small card: the given name with the first surname on two lines, or what fits on one. */
export function smallName(
  { cardNames, shortNames, name }: TreeMark,
  width: number,
  text: number
): { name: string; lines: number } {
  const letters = Math.floor((width - 4) / (CAPTION_LETTER * text))
  for (const one of cardNames ?? []) {
    const fits = one.split(/\s+/).every((word) => word.length <= letters)
    const lines = linesOf(one, letters)
    if (fits && lines <= MOST_NAME_LINES) return { name: one, lines }
  }
  return { name: fittingName(shortNames, width, text) || name, lines: 1 }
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
function ancestorsAcross(ancestors: readonly Drawn[], step: (row: number) => number): Float64Array {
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
    const row = ancestors[father].mark.generation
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

/** Stands each row on the one below it. Gives what is between the focus and the children. */
function setFeet(marks: PlacedMark[], gap: (row: number) => number): Feet {
  const [heights, hangs] = [new Map<number, number>(), new Map<number, number>()]
  for (const { row, height, hang } of marks) {
    heights.set(row, Math.max(heights.get(row) ?? 0, height))
    hangs.set(row, Math.max(hangs.get(row) ?? 0, hang))
  }
  const feet = new Map([[0, 0]])
  let foot = 0
  for (let row = 1; heights.has(row); row++) {
    foot -= heights.get(row - 1)! + gap(row) + hangs.get(row)!
    feet.set(row, foot)
  }
  const [hang, below] = [hangs.get(0)!, gap(0)]
  feet.set(-1, hang + below + (heights.get(-1) ?? 0))
  for (const mark of marks) mark.y = feet.get(mark.row) ?? 0
  return { hang, below }
}

interface Feet {
  /** What the focus and the partners offer besides themselves. */
  hang: number
  /** From there to the children. */
  below: number
}

function coupleRise(height: number, { text }: TreeScale): number {
  return Math.min(COUPLE.most * text, height * COUPLE.share)
}

function ancestorLines(
  ancestors: readonly Drawn[],
  marks: readonly PlacedMark[],
  scale: TreeScale
): TreeLine[] {
  const lines: TreeLine[] = []
  for (let at = 1; at < ancestors.length; at++) {
    const { child, mark } = ancestors[at]
    const [one, below] = [marks[at], marks[child]]
    // What stands for both parents, or a parent alone among the dots.
    if (ancestors[at + 1]?.child !== child) {
      const kind = mark.kind === 'end' ? 'gap' : 'descent'
      lines.push(line(kind, one.x, one.y - BEHIND, below.x, below.y - BEHIND))
      continue
    }
    const other = marks[at + 1]
    const isDot = one.size === 'dot'
    const small = isDot || one.size === 'mini'
    const y = one.y - (isDot ? one.height / 2 : coupleRise(small ? one.height : TARGET, scale))
    const isKnown = one.mark.kind === 'person' && other.mark.kind === 'person'
    // Between two dots there is no room for a double line.
    lines.push(line(isDot ? 'descent' : isKnown ? 'couple' : 'gap', one.x, y, other.x, y))
    lines.push(line('descent', below.x, y, below.x, below.y - BEHIND))
    at++
  }
  return lines
}

function familyLines(
  { partners, children }: TreeDrawing,
  marks: readonly PlacedMark[],
  above: number,
  drops: readonly number[],
  { hang, below }: Feet,
  scale: TreeScale
): TreeLine[] {
  const lines: TreeLine[] = []
  const rise = (partner: number) => coupleRise(TARGET, scale) + Math.max(0, partner) * NEXT_COUPLE
  for (const [at] of partners.entries()) {
    lines.push(line('couple', 0, -rise(at), marks[above + at].x, -rise(at)))
  }
  const groups = [...new Set(children.map(({ partner }) => partner))]
  for (const [order, partner] of groups.entries()) {
    const from = partner < 0 ? 0 : drops[partner]
    const bus = hang + (below * (order + 1)) / (groups.length + 1)
    const kids = marks
      .slice(above + partners.length)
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
  for (const { x, y, width, height, hang } of marks) {
    box.left = Math.min(box.left, x - width / 2)
    box.right = Math.max(box.right, x + width / 2)
    box.top = Math.min(box.top, y - height)
    box.bottom = Math.max(box.bottom, y + hang)
  }
  return box
}

const touches = (a: TreeBox, b: TreeBox) =>
  a.left <= b.right && a.right >= b.left && a.top <= b.bottom && a.bottom >= b.top

/** What has to be in the page while that part of the drawing is in sight. */
export function inSight(
  { marks, lines }: TreeLayout,
  box: TreeBox
): Pick<TreeLayout, 'marks' | 'lines'> {
  return {
    marks: marks.filter(({ x, y, width, height, hang }) =>
      touches({ left: x - width / 2, right: x + width / 2, top: y - height, bottom: y + hang }, box)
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
