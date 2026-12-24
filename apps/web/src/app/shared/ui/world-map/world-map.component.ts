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
  linkedSignal,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core'
import { RtIconComponent } from '../icon/icon.component'
import { STAGE_CONTROL, WHOLE_STAGE, WHOLE_STAGE_CONTROLS } from '../stage-frame/stage-control'
import { RtStageFrameComponent } from '../stage-frame/stage-frame.component'
import { RtStageToggleComponent } from '../stage-frame/stage-toggle.component'
import { frameBoxes, marked, movePath, tapped, type MapCountry, type MapWorld } from './map-marks'
import { MAP_DOTS, MAP_FILLS, MOVE_WIDTHS, type MapTone, type MapWeight } from './map-tones'
import {
  centredOn,
  framed,
  moved,
  onScreen,
  wholeWorld,
  zoomed,
  type MapPoint,
  type MapSize,
  type MapWindow,
} from './map-window'

/** A country with something to show. */
export interface MapShade {
  code: string
  tone: MapTone
}

export interface MapLine {
  from: string
  to: string
  weight: MapWeight
}

const ZOOM_STEP = 1.8
/** What an arrow moves the map by, in pixels. */
const KEYS: Record<string, MapPoint | undefined> = {
  ArrowUp: { x: 0, y: 60 },
  ArrowDown: { x: 0, y: -60 },
  ArrowLeft: { x: 60, y: 0 },
  ArrowRight: { x: -60, y: 0 },
}
/** Pixels a finger may tremble during a tap. */
const TREMOR = 8
/** Marks are worked out again only when the scale has changed by about a fifth. */
const SCALE_STEPS = 4
const DOT = 11

let created = 0

/**
 * The world, with some countries shaded and lines between them. It opens on the
 * `frame`; two fingers or the buttons enlarge it, and one finger moves it. Until
 * it is enlarged, that finger still scrolls the page up and down.
 *
 * The countries come projected on a plane, so moving is a transform and nothing is
 * drawn again. A country too small for a finger gets a mark. It keeps no
 * selection and says what was tapped (`choose`); the keyboard
 * moves the map but reaches no shape, so a page needs the same countries as buttons.
 */
@Component({
  selector: 'rt-world-map',
  imports: [RtIconComponent, RtStageToggleComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // To the edges of the page: every pixel counts for the small countries.
  host: { '[class]': 'shell()' },
  template: `
    <div
      #stage
      data-map-stage
      role="application"
      tabindex="0"
      [attr.aria-label]="keysLabel()"
      (keydown)="press($event)"
      [class]="
        'ring-inside overflow-hidden bg-surface-0 ' +
        (isWholeScreen() ? 'h-full ' : 'h-[clamp(16rem,46dvh,30rem)] ') +
        (isEnlarged() || isWholeScreen() ? 'cursor-grab touch-none' : 'touch-pan-y')
      "
      (click)="tap($event)"
      (wheel)="wheel($event)"
      (pointerdown)="touch($event)"
      (pointermove)="drag($event)"
      (pointerup)="release($event)"
      (pointercancel)="release($event)"
    >
      <svg role="img" class="block size-full select-none" [attr.aria-label]="label()">
        <defs>
          <pattern
            [id]="id + '-hatch'"
            width="5"
            height="5"
            patternUnits="userSpaceOnUse"
            [attr.patternTransform]="'scale(' + unit() + ') rotate(45)'"
          >
            <path class="stroke-ink-2" d="M1 0v5" stroke-width="1.5" />
          </pattern>
          <marker
            markerWidth="5.2"
            markerHeight="5.2"
            refX="6"
            refY="5"
            orient="auto"
            viewBox="-1.5 -1.5 13 13"
            [id]="id + '-tip'"
          >
            <path
              class="fill-ink-1 stroke-surface-0"
              d="M0 0l10 5-10 5z"
              paint-order="stroke"
              stroke-width="2.4"
            />
          </marker>
        </defs>
        <g
          stroke-linejoin="round"
          [attr.transform]="transform()"
          [attr.data-scale]="window().scale"
        >
          <path
            class="fill-surface-0 stroke-hairline-strong"
            [attr.d]="world().outline"
            [attr.stroke-width]="unit()"
          />
          <path
            class="fill-none stroke-hairline"
            [attr.d]="world().graticule"
            [attr.stroke-width]="unit() * 0.7"
          />
          <g class="fill-surface-1 stroke-hairline-strong" [attr.stroke-width]="unit() * 0.7">
            <path [attr.d]="world().land" />
            @for (country of plain(); track country.code) {
              <path [attr.d]="country.path" [attr.data-land]="country.code" />
            }
          </g>
          <g class="cursor-pointer stroke-surface-0" [attr.stroke-width]="unit()">
            @for (country of shaded(); track country.code) {
              @if (country.path) {
                <path
                  [class]="fills[country.tone]"
                  [attr.d]="country.path"
                  [attr.data-code]="country.code"
                  [attr.data-tone]="country.tone"
                />
                @if (country.tone === 'guess') {
                  <path
                    class="pointer-events-none stroke-ink-2"
                    [attr.d]="country.path"
                    [attr.fill]="'url(#' + id + '-hatch)'"
                    [attr.stroke-dasharray]="unit() * 3 + ' ' + unit() * 2"
                  />
                }
              }
            }
          </g>
          @if (chosen(); as chosen) {
            @if (chosen.path) {
              <g class="pointer-events-none fill-none">
                <path
                  class="stroke-surface-0"
                  [attr.d]="chosen.path"
                  [attr.stroke-width]="unit() * 5"
                />
                <path
                  data-selected
                  class="stroke-accent"
                  [attr.d]="chosen.path"
                  [attr.stroke-width]="unit() * 2.5"
                />
              </g>
            }
          }
          <!-- A dot is a line without length: its size is one width for all of them. -->
          <g class="pointer-events-none fill-none" stroke-linecap="round">
            <g class="stroke-surface-0" [attr.stroke-width]="unit() * (dot + 4)">
              @for (mark of marks(); track mark.code) {
                <path [attr.d]="mark.dot" />
              }
            </g>
            <g class="stroke-ink-1" [attr.stroke-width]="unit() * (dot + 1.5)">
              @for (mark of marks(); track mark.code) {
                <path [attr.d]="mark.dot" />
              }
            </g>
            <g [attr.stroke-width]="unit() * (dot - 1)">
              @for (mark of marks(); track mark.code) {
                <path
                  [class]="dots[mark.tone]"
                  [attr.d]="mark.dot"
                  [attr.data-mark]="mark.code"
                  [attr.data-tone]="mark.tone"
                />
              }
            </g>
            @if (chosenDot(); as d) {
              <path
                class="stroke-surface-0"
                [attr.d]="d"
                [attr.stroke-width]="unit() * (dot + 9)"
              />
              <path class="stroke-accent" [attr.d]="d" [attr.stroke-width]="unit() * (dot + 6)" />
              <path class="stroke-surface-0" [attr.d]="d" [attr.stroke-width]="unit() * dot" />
              <path
                data-selected
                class="stroke-accent"
                [attr.d]="d"
                [attr.stroke-width]="unit() * (dot - 4)"
              />
            }
          </g>
          <g class="pointer-events-none fill-none">
            @for (group of curves(); track group.weight) {
              @for (line of group.lines; track line.key) {
                <path
                  class="stroke-surface-0"
                  [attr.d]="line.path"
                  [attr.stroke-width]="unit() * (group.width + 4)"
                />
                <path
                  class="stroke-ink-1"
                  [attr.d]="line.path"
                  [attr.stroke-width]="unit() * group.width"
                  [attr.marker-end]="'url(#' + id + '-tip)'"
                  [attr.data-line]="line.key"
                  [attr.data-weight]="group.weight"
                />
              }
            }
          </g>
        </g>
      </svg>
    </div>
    <div [class]="controls()">
      <button
        #fit
        type="button"
        data-testid="map.fit"
        [class]="corner('top-1 left-14')"
        (click)="showFrame()"
      >
        <rt-icon name="square-square" [label]="fitLabel()" />
      </button>
      <button
        type="button"
        data-testid="map.whole"
        [class]="corner('top-1 left-1')"
        (click)="showWorld()"
      >
        <rt-icon name="globe" [label]="wholeLabel()" />
      </button>
      <button
        type="button"
        data-testid="map.zoomOut"
        [class]="corner('bottom-1 left-1')"
        (click)="zoom(1 / step)"
      >
        <rt-icon name="minus" [label]="zoomOutLabel()" />
      </button>
      <button
        type="button"
        data-testid="map.zoomIn"
        [class]="corner('right-1 bottom-1')"
        (click)="zoom(step)"
      >
        <rt-icon name="plus" [label]="zoomInLabel()" />
      </button>
    </div>
    <rt-stage-toggle />
  `,
})
export class RtWorldMapComponent {
  readonly world = input.required<MapWorld>()
  /** The most important first: its mark stays when two meet. */
  readonly shades = input.required<readonly MapShade[]>()
  /** From one country to another, drawn over the shades. */
  readonly lines = input<readonly MapLine[]>([])
  /**
   * The countries of the first view, the most important first. The map does not follow a later change: the frame
   * button does, or another `subject`.
   */
  readonly frame = input.required<readonly string[]>()
  /** What the map is about. A new one is framed again, unless somebody has moved the map. */
  readonly subject = input<unknown>(null)
  /** The countries to look for outside the view. */
  readonly watched = input<readonly string[]>([])
  readonly selected = input<string | null>(null)
  /** What the drawing shows, and where the same is in words. */
  readonly label = input.required<string>()
  /** How to move it with the keyboard. */
  readonly keysLabel = input.required<string>()
  readonly zoomInLabel = input.required<string>()
  readonly zoomOutLabel = input.required<string>()
  /** Back to the countries of the frame. */
  readonly fitLabel = input.required<string>()
  readonly wholeLabel = input.required<string>()

  /** The code of a shaded country, or `null` for a tap anywhere else. */
  readonly choose = output<string | null>()
  /** Those of `watched` that are out of sight, each time the map stands still. */
  readonly outsideChange = output<readonly string[]>()

  private readonly stage = viewChild.required<ElementRef<HTMLElement>>('stage')
  private readonly fit = viewChild.required<ElementRef<HTMLElement>>('fit')
  protected readonly id = `rt-world-map-${++created}`

  private readonly size = signal<MapSize>({ width: 390, height: 340 })
  /** Set once somebody has moved it: until then it follows the frame. */
  private readonly own = signal<MapWindow | null>(null)
  /** Fingers on the drawing, in pixels of the stage. */
  private readonly fingers = new Map<number, MapPoint>()
  private wasDragged = false
  /** Until a hand moves it, enlarging goes on towards the most important country. */
  private isGuided = true
  private pressedAt: MapPoint = { x: 0, y: 0 }

  protected readonly fills = MAP_FILLS
  protected readonly dots = MAP_DOTS
  private readonly stageFrame = inject(RtStageFrameComponent, { optional: true })
  /** The drawing has the whole screen. */
  protected readonly isWholeScreen = computed(() => this.stageFrame?.isWhole() ?? false)
  protected readonly shell = computed(() =>
    this.isWholeScreen() ? WHOLE_STAGE : 'relative -mx-4 block border-y border-hairline-strong'
  )
  protected readonly controls = computed(() =>
    this.isWholeScreen() ? WHOLE_STAGE_CONTROLS : 'contents'
  )
  protected readonly step = ZOOM_STEP
  protected readonly dot = DOT

  private readonly byCode = computed(
    () => new Map(this.world().countries.map((country) => [country.code, country]))
  )
  private readonly framedCodes = linkedSignal<unknown, readonly string[]>({
    source: this.subject,
    computation: () => untracked(this.frame),
  })
  private readonly home = computed(() =>
    framed(frameBoxes(this.countriesOf(this.framedCodes())), this.size(), this.world())
  )
  protected readonly window = computed(() => this.own() ?? this.home())
  protected readonly isEnlarged = computed(() => this.window().scale > this.home().scale * 1.01)
  /** One pixel, in units of the drawing: what a line needs to keep its width. */
  protected readonly unit = computed(() => 1 / this.window().scale)
  protected readonly transform = computed(() => {
    const { scale, x, y } = this.window()
    return `translate(${x} ${y}) scale(${scale})`
  })

  private readonly isHeld = signal(false)
  private readonly outside = computed(
    () => {
      const [{ width, height }, window] = [this.size(), this.window()]
      return this.countriesOf(this.watched())
        .filter(({ point }) => {
          const { x, y } = onScreen(window, point)
          return x < 0 || x > width || y < 0 || y > height
        })
        .map(({ code }) => code)
    },
    { equal: (a, b) => a.join() === b.join() }
  )

  protected readonly shaded = computed(() =>
    this.shades().flatMap(({ code, tone }) => {
      const country = this.byCode().get(code)
      return country ? [{ ...country, tone }] : []
    })
  )
  protected readonly plain = computed(() => {
    const shaded = new Set(this.shades().map(({ code }) => code))
    return this.world().countries.filter(({ code, path }) => path && !shaded.has(code))
  })
  private readonly markScale = computed(
    () => 2 ** (Math.round(Math.log2(this.window().scale) * SCALE_STEPS) / SCALE_STEPS)
  )
  private readonly markedCountries = computed(() => marked(this.shaded(), this.markScale()))
  protected readonly marks = computed(() => {
    const tones = new Map(this.shades().map(({ code, tone }) => [code, tone]))
    // The first ones last, over the others.
    return this.markedCountries()
      .map(({ code, point }) => ({ code, tone: tones.get(code)!, dot: dotAt(point) }))
      .reverse()
  })
  protected readonly chosen = computed(() => this.byCode().get(this.selected() ?? '') ?? null)
  protected readonly chosenDot = computed(() => {
    const chosen = this.chosen()
    if (chosen === null) return null
    const isMarked = marked([chosen], this.markScale()).length > 0
    return isMarked ? dotAt(chosen.point) : null
  })

  protected readonly curves = computed(() => {
    const at = this.byCode()
    // The widest on top.
    return ([1, 2, 3] as const).map((weight) => ({
      weight,
      width: MOVE_WIDTHS[weight],
      lines: this.lines().flatMap((line) => {
        const [from, to] = [at.get(line.from), at.get(line.to)]
        if (line.weight !== weight || !from || !to) return []
        return [{ key: `${line.from}-${line.to}`, path: movePath(from.point, to.point) }]
      }),
    }))
  })

  constructor() {
    // Chosen in a list, a country may be out of sight.
    effect(() => {
      const chosen = this.chosen()
      if (chosen !== null) untracked(() => this.bringIntoSight(chosen))
    })
    effect(() => {
      if (!this.isHeld()) this.outsideChange.emit(this.outside())
    })
    const destroyed = inject(DestroyRef)
    afterNextRender(() => {
      const stage = this.stage().nativeElement
      const measure = () => {
        const { clientWidth: width, clientHeight: height } = stage
        if (width > 0 && height > 0) this.resize({ width, height })
      }
      measure()
      if (typeof ResizeObserver !== 'undefined') {
        const observer = new ResizeObserver(measure)
        observer.observe(stage)
        destroyed.onDestroy(() => observer.disconnect())
      }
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
    this.fit().nativeElement.focus({ preventScroll: true })
  }

  protected showFrame(): void {
    this.isGuided = true
    this.framedCodes.set(this.frame())
    this.own.set(null)
  }

  /** Also for a button of the page. */
  showWorld(): void {
    this.isGuided = true
    this.own.set(wholeWorld(this.size(), this.world()))
  }

  /** Towards the selected country, or the most important one while nobody has moved the map. */
  protected zoom(factor: number): void {
    const [size, world, window] = [this.size(), this.world(), this.window()]
    const [first] = this.shaded()
    const towards = this.chosen() ?? (factor > 1 && this.isGuided && first ? first : null)
    this.own.set(
      towards === null
        ? zoomed(window, factor, { x: size.width / 2, y: size.height / 2 }, size, world)
        : centredOn(
            { x: towards.point[0], y: towards.point[1] },
            window.scale * factor,
            size,
            world
          )
    )
  }

  protected press(event: KeyboardEvent): void {
    if (event.ctrlKey || event.metaKey || event.altKey) return
    const by = KEYS[event.key]
    if (by) this.change((window, size, world) => moved(window, by, size, world))
    else if (event.key === '+') this.zoom(ZOOM_STEP)
    else if (event.key === '-') this.zoom(1 / ZOOM_STEP)
    else if (event.key === '0') this.showFrame()
    else return
    event.preventDefault()
  }

  protected tap(event: MouseEvent): void {
    if (this.wasDragged) return
    const under = (event.target as Element).closest('[data-code]')?.getAttribute('data-code')
    const code = tapped(this.pointOf(event), under ?? null, this.markedCountries(), this.window())
    this.choose.emit(code)
  }

  /** A pinch on a trackpad arrives as a wheel with Ctrl; a plain wheel scrolls the page. */
  protected wheel(event: WheelEvent): void {
    if (!event.ctrlKey) return
    event.preventDefault()
    this.change((window, size, world) =>
      zoomed(window, Math.exp(-event.deltaY / 100), this.pointOf(event), size, world)
    )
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
      if (other === undefined && isTremor) return
      this.wasDragged = true
      this.isHeld.set(true)
    }
    // From here on the browser owes it every move, also outside; a tap must not get this far.
    this.stage().nativeElement.setPointerCapture?.(event.pointerId)
    this.fingers.set(event.pointerId, now)
    if (other === undefined) {
      const by = { x: now.x - before.x, y: now.y - before.y }
      this.change((window, size, world) => moved(window, by, size, world))
      return
    }
    const [from, to] = [middle(before, other), middle(now, other)]
    const factor = distance(now, other) / Math.max(1, distance(before, other))
    const by = { x: to.x - from.x, y: to.y - from.y }
    this.change((window, size, world) =>
      moved(zoomed(window, factor, from, size, world), by, size, world)
    )
  }

  protected release(event: PointerEvent): void {
    this.fingers.delete(event.pointerId)
    if (this.fingers.size > 0) return
    this.isHeld.set(false)
    // After the click that a drag with a mouse ends in. The next one may come without a pointer.
    setTimeout(() => (this.wasDragged = false))
  }

  private change(next: (window: MapWindow, size: MapSize, world: MapSize) => MapWindow): void {
    this.isGuided = false
    this.own.set(next(this.window(), this.size(), this.world()))
  }

  /** What was in the middle stays there. */
  private resize(size: MapSize): void {
    const before = this.size()
    if (before.width === size.width && before.height === size.height) return
    this.size.set(size)
    this.own.update((window) => {
      if (window === null) return null
      const { scale, x, y } = window
      const at = { x: (before.width / 2 - x) / scale, y: (before.height / 2 - y) / scale }
      return centredOn(at, scale, size, this.world())
    })
  }

  private bringIntoSight({ point }: MapCountry): void {
    const [{ width, height }, window] = [this.size(), this.window()]
    const { x, y } = onScreen(window, point)
    const isSeen = x > width * 0.1 && x < width * 0.9 && y > height * 0.1 && y < height * 0.9
    if (isSeen) return
    const at = { x: point[0], y: point[1] }
    this.own.set(centredOn(at, window.scale, this.size(), this.world()))
  }

  private countriesOf(codes: readonly string[]): MapCountry[] {
    return codes.flatMap((code) => this.byCode().get(code) ?? [])
  }

  private pointOf({ clientX, clientY }: MouseEvent): MapPoint {
    const { left, top } = this.stage().nativeElement.getBoundingClientRect()
    return { x: clientX - left, y: clientY - top }
  }
}

function dotAt([x, y]: readonly number[]): string {
  return `M${x} ${y}h0`
}

function middle(a: MapPoint, b: MapPoint): MapPoint {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
}

function distance(a: MapPoint, b: MapPoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y)
}
