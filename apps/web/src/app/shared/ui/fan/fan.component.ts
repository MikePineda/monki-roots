import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core'
import { RtIconComponent } from '../icon/icon.component'
import { STAGE_CONTROL, WHOLE_STAGE, WHOLE_STAGE_CONTROLS } from '../stage-frame/stage-control'
import { RtStageFrameComponent } from '../stage-frame/stage-frame.component'
import { RtStageToggleComponent } from '../stage-frame/stage-toggle.component'
import {
  CENTRE_RADIUS,
  FAN_GENERATIONS,
  FAN_SIZE,
  arcAt,
  baselinePath,
  crestPath,
  fittingText,
  gapPath,
  middleOf,
  sectorPath,
} from './fan-geometry'
import { FAN_CRESTS, FAN_INKS, FAN_SHAPES, type FanTone } from './fan-tones'
import {
  WHOLE_FAN,
  moved,
  showing,
  zoomed,
  zoomedOn,
  type FanPoint,
  type FanWindow,
} from './fan-window'

/** Somebody known. A place without a sector is a gap, and the fan draws its outline. */
export interface FanSector {
  /** Ahnentafel number: 2 is the father of the centre, 3 the mother, 4 the father's father… */
  position: number
  /** Whose it is: selecting one sector marks all of the same person. */
  key: string
  tone: FanTone
  /** What may be printed inside, the best first. The first one that fits is. */
  texts: readonly string[]
}

/** Where an arrow key leads: `out` to the parents, `child` back towards the centre. */
export type FanMove = 'out' | 'child' | 'previous' | 'next'

const MOVES: Record<string, FanMove> = {
  ArrowUp: 'out',
  ArrowDown: 'child',
  ArrowLeft: 'previous',
  ArrowRight: 'next',
}
const ZOOM_STEP = 1.6
/** Pixels a finger may tremble during a tap. */
const TREMOR = 8
const CREST_WIDTH = 4

let created = 0

/**
 * Seven generations around a person: the father's side above, the mother's
 * below, each generation one ring. Known ancestors are sectors and the others
 * dashed outlines. Two fingers or the buttons enlarge it, and one finger moves
 * it once it is larger; until then that finger scrolls the page.
 *
 * It keeps no selection: it says what was tapped (`choose`), where an arrow
 * leads (`move`) and that Enter was pressed (`enter`). The outer sectors are
 * far below 44 px, so a page with a fan needs a table and step buttons too.
 */
@Component({
  selector: 'rt-fan',
  imports: [RtIconComponent, RtStageToggleComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // To the edges of the page: every pixel counts for the outer rings.
  host: { '[class]': 'shell()' },
  template: `
    <div
      #stage
      role="application"
      tabindex="0"
      [class]="
        'ring-inside block ' +
        (isWholeScreen() ? 'h-full ' : '') +
        (isWhole() && !isWholeScreen() ? 'touch-pan-y' : 'cursor-grab touch-none')
      "
      [attr.aria-label]="keysLabel()"
      (keydown)="press($event)"
      (click)="tap($event)"
      (wheel)="wheel($event)"
      (pointerdown)="touch($event)"
      (pointermove)="drag($event)"
      (pointerup)="release($event)"
      (pointercancel)="release($event)"
    >
      <svg
        role="img"
        [class]="'block w-full select-none ' + (isWholeScreen() ? 'h-full' : '')"
        [attr.viewBox]="viewBox"
        [attr.aria-label]="label()"
      >
        <g
          [class]="held() ? '' : 'transition-transform duration-(--motion-base)'"
          [style.transform]="transform()"
        >
          @for (gap of gaps(); track gap.position) {
            <path data-unknown stroke-width="0.8" [class]="shapes.unknown" [attr.d]="gap.path" />
          }
          @for (sector of drawn(); track sector.position) {
            <path
              stroke-width="1.5"
              [class]="'cursor-pointer ' + shapes[sector.tone]"
              [attr.d]="sector.path"
              [attr.data-position]="sector.position"
              [attr.data-tone]="sector.tone"
            />
            @if (sector.crest) {
              <path
                class="pointer-events-none fill-none"
                [class]="sector.crest.colour"
                [attr.stroke-width]="crestWidth"
                [attr.d]="sector.crest.path"
              />
            }
            @if (sector.text; as text) {
              <path class="fill-none" [id]="sector.baselineId" [attr.d]="sector.baseline" />
              <text
                class="type-fan pointer-events-none"
                [class]="inks[sector.tone]"
                text-anchor="middle"
              >
                <textPath startOffset="50%" [attr.href]="'#' + sector.baselineId">
                  {{ text }}
                </textPath>
              </text>
            }
          }
          <circle
            class="cursor-pointer fill-surface-0 stroke-ink-1"
            stroke-width="1.5"
            data-position="1"
            [attr.cx]="middle"
            [attr.cy]="middle"
            [attr.r]="centreRadius - 2"
          />
          <text
            class="type-fan-centre pointer-events-none fill-ink-1"
            text-anchor="middle"
            dominant-baseline="central"
            [attr.x]="middle"
            [attr.y]="middle"
          >
            {{ centre() }}
          </text>
          <g class="pointer-events-none fill-none" stroke-linejoin="round">
            @for (path of line(); track $index) {
              <path class="stroke-ink-1" stroke-width="1.5" [attr.d]="path" />
            }
            @for (path of chosen(); track $index) {
              <path class="stroke-surface-0" stroke-width="6" [attr.d]="path" />
              <path data-selected class="stroke-accent" stroke-width="3" [attr.d]="path" />
            }
          </g>
        </g>
      </svg>
    </div>
    <div [class]="controls()">
      <button
        type="button"
        data-testid="fan.reset"
        [class]="corner('top-0 left-1')"
        (click)="window.set(whole)"
      >
        <rt-icon name="square-square" [label]="resetLabel()" />
      </button>
      <button
        type="button"
        data-testid="fan.zoomOut"
        [class]="corner('bottom-0 left-1')"
        (click)="zoom(1 / step)"
      >
        <rt-icon name="minus" [label]="zoomOutLabel()" />
      </button>
      <button
        type="button"
        data-testid="fan.zoomIn"
        [class]="corner('right-1 bottom-0')"
        (click)="zoom(step)"
      >
        <rt-icon name="plus" [label]="zoomInLabel()" />
      </button>
    </div>
    <rt-stage-toggle />
  `,
})
export class RtFanComponent {
  readonly sectors = input.required<readonly FanSector[]>()
  /** Who is in the middle, in a few letters. */
  readonly centre = input.required<string>()
  /** What the drawing shows, and that the table has the same. */
  readonly label = input.required<string>()
  /** How to walk it with the keyboard. */
  readonly keysLabel = input.required<string>()
  readonly zoomInLabel = input.required<string>()
  readonly zoomOutLabel = input.required<string>()
  readonly resetLabel = input.required<string>()
  readonly generations = input(FAN_GENERATIONS)
  /** Position of the selected sector; 1 is the centre. */
  readonly selected = input<number | null>(null)

  readonly choose = output<number>()
  readonly move = output<FanMove>()
  readonly enter = output<void>()

  private readonly stage = viewChild.required<ElementRef<HTMLElement>>('stage')
  private readonly id = `rt-fan-${++created}`

  protected readonly window = signal<FanWindow>(WHOLE_FAN)
  /** Fingers on the drawing, in its units. */
  private readonly fingers = new Map<number, FanPoint>()
  protected readonly held = signal(false)
  private wasDragged = false
  private pressedAt: FanPoint = { x: 0, y: 0 }

  protected readonly shapes = FAN_SHAPES
  protected readonly inks = FAN_INKS
  private readonly stageFrame = inject(RtStageFrameComponent, { optional: true })
  /** The drawing has the whole screen. */
  protected readonly isWholeScreen = computed(() => this.stageFrame?.isWhole() ?? false)
  protected readonly shell = computed(() =>
    this.isWholeScreen() ? WHOLE_STAGE : 'relative -mx-4 block'
  )
  protected readonly controls = computed(() =>
    this.isWholeScreen() ? WHOLE_STAGE_CONTROLS : 'contents'
  )
  protected readonly step = ZOOM_STEP
  protected readonly whole = WHOLE_FAN
  protected readonly middle = FAN_SIZE / 2
  protected readonly centreRadius = CENTRE_RADIUS
  protected readonly crestWidth = CREST_WIDTH
  protected readonly viewBox = `0 0 ${FAN_SIZE} ${FAN_SIZE}`

  protected readonly isWhole = computed(() => this.window().scale === 1)
  protected readonly transform = computed(() => {
    const { scale, x, y } = this.window()
    return `translate(${x}px, ${y}px) scale(${scale})`
  })

  protected readonly drawn = computed(() =>
    this.sectors()
      .filter(({ position }) => position > 1 && position < 2 ** (this.generations() + 1))
      .map(({ position, tone, texts }) => {
        const arc = arcAt(position)
        const colour = FAN_CRESTS[tone]
        const text = fittingText(arc, texts)
        return {
          ...{ position, tone, text },
          path: sectorPath(arc),
          crest: colour ? { colour, path: crestPath(arc, CREST_WIDTH) } : null,
          baseline: text === null ? null : baselinePath(arc),
          baselineId: `${this.id}-${position}`,
        }
      })
  )

  protected readonly gaps = computed(() => {
    const known = new Set(this.sectors().map(({ position }) => position))
    const gaps: { position: number; path: string }[] = []
    for (let position = 2; position < 2 ** (this.generations() + 1); position++) {
      if (known.has(position)) continue
      const isLast = Number.isInteger(Math.log2(position + 1))
      const next = isLast ? (position + 1) / 2 : position + 1
      gaps.push({ position, path: gapPath(arcAt(position), known.has(next)) })
    }
    return gaps
  })

  /** Every sector of the selected person. */
  protected readonly chosen = computed(() => {
    const selected = this.selected()
    const key = this.sectors().find(({ position }) => position === selected)?.key
    return this.sectors()
      .filter((sector) => key !== undefined && sector.key === key)
      .map(({ position }) => outline(position))
  })

  /** From the selected sector down to the centre. */
  protected readonly line = computed(() => {
    const paths: string[] = []
    for (let at = (this.selected() ?? 0) >> 1; at > 1; at >>= 1) paths.push(outline(at))
    return paths
  })

  constructor() {
    // Steps and arrows may lead out of an enlarged drawing.
    effect(() => {
      const selected = this.selected()
      if (selected !== null) {
        untracked(() => this.window.update((window) => showing(window, middleOf(selected))))
      }
    })
    const destroyed = inject(DestroyRef)
    afterNextRender(() => {
      const stage = this.stage().nativeElement
      // Two fingers are for the drawing. Angular's own listeners are passive for touches in some browsers.
      const hold = (event: TouchEvent) => {
        if (event.touches.length > 1 && event.cancelable) event.preventDefault()
      }
      stage.addEventListener('touchmove', hold, { passive: false })
      destroyed.onDestroy(() => stage.removeEventListener('touchmove', hold))
    })
  }

  /** In the page each control has a corner; over the whole screen they are a row. */
  protected corner(place: string): string {
    return this.isWholeScreen() ? STAGE_CONTROL : `${STAGE_CONTROL} absolute ${place}`
  }

  /** For a page that took away what had the focus. */
  focus(): void {
    this.stage().nativeElement.focus({ preventScroll: true })
  }

  /** Without a finger to say where, towards the selected sector. */
  protected zoom(factor: number): void {
    const selected = this.selected()
    this.window.update((window) =>
      selected === null
        ? zoomed(window, factor, middleOf(1))
        : zoomedOn(window, factor, middleOf(selected))
    )
  }

  protected press(event: KeyboardEvent): void {
    if (event.ctrlKey || event.metaKey || event.altKey) return
    const move = MOVES[event.key]
    if (move) this.move.emit(move)
    else if (event.key === 'Enter') this.enter.emit()
    else if (event.key === '+') this.zoom(ZOOM_STEP)
    else if (event.key === '-') this.zoom(1 / ZOOM_STEP)
    else if (event.key === '0') this.window.set(WHOLE_FAN)
    else return
    event.preventDefault()
  }

  protected tap(event: Event): void {
    if (this.wasDragged) return
    const position = (event.target as Element).closest('[data-position]')
    if (position) this.choose.emit(Number(position.getAttribute('data-position')))
  }

  /** A pinch on a trackpad arrives as a wheel with Ctrl; a plain wheel scrolls the page. */
  protected wheel(event: WheelEvent): void {
    if (!event.ctrlKey) return
    event.preventDefault()
    const point = this.pointOf(event)
    this.window.update((window) => zoomed(window, Math.exp(-event.deltaY / 100), point))
  }

  protected touch(event: PointerEvent): void {
    if (event.button !== 0) return
    if (this.fingers.size === 0) {
      this.wasDragged = false
      this.pressedAt = { x: event.clientX, y: event.clientY }
    }
    this.fingers.set(event.pointerId, this.pointOf(event))
  }

  protected drag(event: PointerEvent): void {
    const before = this.fingers.get(event.pointerId)
    if (before === undefined) return
    // Let go outside, before the drawing had captured it.
    if (event.buttons === 0) return this.release(event)
    const now = this.pointOf(event)
    const other = [...this.fingers].find(([id]) => id !== event.pointerId)?.[1]
    if (!this.wasDragged) {
      const { x, y } = this.pressedAt
      const isTremor = Math.hypot(event.clientX - x, event.clientY - y) < TREMOR
      if (other === undefined && (isTremor || this.isWhole())) return
      this.wasDragged = true
      this.held.set(true)
    }
    // From here on the browser owes it every move, also outside; a tap must not get this far.
    this.stage().nativeElement.setPointerCapture?.(event.pointerId)
    this.fingers.set(event.pointerId, now)
    if (other === undefined) {
      this.window.update((window) => moved(window, { x: now.x - before.x, y: now.y - before.y }))
      return
    }
    const [from, to] = [middle(before, other), middle(now, other)]
    const factor = distance(now, other) / Math.max(1, distance(before, other))
    this.window.update((window) =>
      moved(zoomed(window, factor, from), { x: to.x - from.x, y: to.y - from.y })
    )
  }

  protected release(event: PointerEvent): void {
    this.fingers.delete(event.pointerId)
    if (this.fingers.size > 0) return
    this.held.set(false)
    // After the click that a drag with a mouse ends in. The next one may come without a pointer.
    setTimeout(() => (this.wasDragged = false))
  }

  /** In the units of the drawing. */
  private pointOf({ clientX, clientY }: MouseEvent): FanPoint {
    const { left, top, width, height } = this.stage().nativeElement.getBoundingClientRect()
    // The square of the drawing is as large as fits, in the middle of its frame.
    const side = Math.min(width, height) || width || FAN_SIZE
    const unit = FAN_SIZE / side
    const [x, y] = [clientX - left - (width - side) / 2, clientY - top - (height - side) / 2]
    return { x: x * unit, y: y * unit }
  }
}

function outline(position: number): string {
  if (position > 1) return sectorPath(arcAt(position))
  const [middle, radius] = [FAN_SIZE / 2, CENTRE_RADIUS - 2]
  const half = `a${radius} ${radius} 0 1 0 `
  return `M${middle - radius} ${middle}${half}${2 * radius} 0${half}${-2 * radius} 0Z`
}

function middle(a: FanPoint, b: FanPoint): FanPoint {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
}

function distance(a: FanPoint, b: FanPoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y)
}
