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
import { isDesktopWide } from '../breakpoint/desktop-width'
import { RtIconComponent } from '../icon/icon.component'
import { coveredFoot } from '../stage-frame/covered-foot'
import { keepClearOfThePeek } from '../stage-frame/keep-clear'
import { STAGE_CONTROL, WHOLE_STAGE } from '../stage-frame/stage-control'
import { RtStageControlsComponent, type StageAction } from '../stage-frame/stage-controls.component'
import { RtStageFrameComponent } from '../stage-frame/stage-frame.component'
import {
  PLATE_IN_THE_PAGE,
  PLATE_OVER_ALL,
  PLATE_WORDS,
  STAGE_IN_THE_PAGE,
} from '../stage-frame/stage-plate'
import { RtStageToggleComponent } from '../stage-frame/stage-toggle.component'
import { starAt, type StarName, type StarSky } from './star-marks'
import { paintOver, paintSky, readInk, type StarInk } from './star-painter'
import {
  centredOn,
  moved,
  onScreen,
  rimRadius,
  wholeSky,
  zoomed,
  type StarPoint,
  type StarStage,
  type StarWindow,
} from './star-window'

const ZOOM_STEP = 2
const DOUBLE_TAP = { factor: 2.5, time: 350, distance: 30 }
/** What a choice opens can cover the stars: a quick second tap must still find the sky. */
const CHOICE_REST = 220
/** What an arrow moves the sky by, in pixels. */
const KEYS: Record<string, StarPoint | undefined> = {
  ArrowUp: { x: 0, y: 60 },
  ArrowDown: { x: 0, y: -60 },
  ArrowLeft: { x: 60, y: 0 },
  ArrowRight: { x: -60, y: 0 },
}
/** Pixels a finger may tremble during a tap. */
const TREMOR = 8
/** A wheel says nothing when it stops. */
const WHEEL_REST = 150
/** More pixels than these for each one of the page cost memory and nobody sees them. */
const MOST_PIXELS = 3
/** Sky drawn beyond each edge, as a part of the stage: what a finger can uncover. */
const SPARE = 0.35
/** Stretched more than this, the drawing in use is made again also in the middle of a pinch. */
const MOST_STRETCH = 1.8

/** The sky as it was last drawn, larger than the stage. */
interface Drawn {
  canvas: HTMLCanvasElement
  /** Everything it was made from but the window. */
  sky: StarSky
  ink: StarInk
  stage: StarStage
  window: StarWindow
}

/**
 * A star chart: the pole in the middle, a ring for each generation and a star for each
 * person, on one canvas. Two fingers, a double tap or the buttons enlarge it, and one finger
 * moves it; until it is enlarged, that finger still scrolls the page up and down.
 *
 * Tens of thousands of stars are drawn once into a canvas of its own, larger than the stage. While
 * a finger moves the sky only that image moves, and it is drawn again, sharp, when the
 * finger lets go. Nothing moves by itself.
 *
 * It stands on a plate. The buttons are pills on it on a desktop, round ones over the whole
 * screen and one row under it in the page of a phone. What has `rtStarLegend` stands at its
 * bottom left on a desktop; a phone has it behind "Más opciones".
 *
 * It keeps no selection and says what was tapped (`choose`). The keyboard moves the sky but
 * reaches no star, so a page needs the same persons in a list.
 */
@Component({
  selector: 'rt-star-chart',
  imports: [RtIconComponent, RtStageControlsComponent, RtStageToggleComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class]': 'shell()',
    '[attr.data-scale]': 'window().scale',
    '[attr.data-selected-at]': 'selectedAt()',
  },
  template: `
    <div [class]="plate()" [style.padding-bottom.px]="covered() || null">
      <div
        #stage
        data-star-stage
        role="application"
        tabindex="0"
        [attr.aria-label]="keysLabel()"
        [class]="
          'ring-inside min-w-0 overflow-hidden rounded-sm ' +
          (isWholeScreen()
            ? 'min-h-0 flex-1 '
            : 'aspect-square max-h-[calc(100dvh-10rem)] desktop:aspect-auto desktop:max-h-none desktop:min-h-0 desktop:flex-1 ') +
          (isEnlarged() || isWholeScreen() ? 'cursor-grab touch-none' : 'touch-pan-y')
        "
        (keydown)="press($event)"
        (click)="tap($event)"
        (wheel)="wheel($event)"
        (pointerdown)="touch($event)"
        (pointermove)="drag($event)"
        (pointerup)="release($event)"
        (pointercancel)="release($event)"
      >
        <canvas
          #canvas
          role="img"
          class="block size-full select-none"
          [attr.aria-label]="label()"
        ></canvas>
        <span #probe hidden></span>
      </div>
      @if (isDesktop()) {
        <div [class]="plateWords">
          <ng-content select="[rtStarLegend]" />
        </div>
      }
    </div>
    <rt-stage-controls
      [actions]="actions()"
      [wholeLabel]="wholeScreenLabel()"
      (act)="take($event)"
    />
    @if (!isDesktop()) {
      <div class="flex items-center justify-between gap-2 pt-2">
        @if (!isWholeScreen()) {
          <div class="flex gap-2">
            @for (action of actions(); track action.id) {
              <button
                type="button"
                [class]="round"
                [attr.data-testid]="action.testId"
                (click)="take(action.id)"
              >
                <rt-icon [name]="action.icon" [label]="action.label" />
              </button>
            }
          </div>
        }
        <rt-stage-toggle [inRow]="round" />
      </div>
    }
  `,
})
export class RtStarChartComponent {
  readonly sky = input.required<StarSky>()
  /** Of the constellations; those without room are left out until the sky is enlarged. */
  readonly names = input<readonly StarName[]>([])
  readonly selected = input<number | null>(null)
  /** What the drawing shows, and where the same is in words. */
  readonly label = input.required<string>()
  /** How to move it with the keyboard. */
  readonly keysLabel = input.required<string>()
  readonly zoomInLabel = input.required<string>()
  readonly zoomOutLabel = input.required<string>()
  /** "Ver todo". */
  readonly wholeLabel = input.required<string>()
  /** "Pantalla completa". */
  readonly wholeScreenLabel = input.required<string>()
  /** Who the pole is, in a word: "Tú". */
  readonly poleName = input('')

  /** The star, or `null` for a tap on the empty sky. */
  readonly choose = output<number | null>()

  private readonly stage = viewChild.required<ElementRef<HTMLElement>>('stage')
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas')
  private readonly probe = viewChild.required<ElementRef<HTMLElement>>('probe')

  private readonly size = signal<StarStage>({ width: 390, height: 390 })
  /** Set once somebody has moved it. */
  private readonly own = signal<StarWindow | null>(null)
  private readonly ink = signal<StarInk | null>(null)
  /** A hand is moving the sky. */
  private readonly isHeld = signal(false)
  private readonly fingers = new Map<number, StarPoint>()
  private wasDragged = false
  private pressedAt: StarPoint = { x: 0, y: 0 }
  private lastTap: (StarPoint & { time: number }) | null = null
  private choice: ReturnType<typeof setTimeout> | undefined
  private wheelRest: ReturnType<typeof setTimeout> | undefined
  private drawn: Drawn | null = null
  private frame: number | null = null

  private readonly stageFrame = inject(RtStageFrameComponent, { optional: true })
  /** The drawing has the whole screen. */
  protected readonly isWholeScreen = computed(() => this.stageFrame?.isWhole() ?? false)
  protected readonly shell = computed(() =>
    this.isWholeScreen() ? WHOLE_STAGE : STAGE_IN_THE_PAGE
  )
  protected readonly plate = computed(() =>
    this.isWholeScreen() ? PLATE_OVER_ALL : PLATE_IN_THE_PAGE
  )
  /** By whoever was chosen, who stands over the foot of the whole screen. */
  protected readonly covered = coveredFoot(this.stageFrame)
  protected readonly isDesktop = isDesktopWide()
  protected readonly round = STAGE_CONTROL
  protected readonly plateWords = PLATE_WORDS
  protected readonly actions = computed<StageAction[]>(() => [
    { id: 'zoomOut', testId: 'stars.zoomOut', icon: 'minus', label: this.zoomOutLabel() },
    { id: 'zoomIn', testId: 'stars.zoomIn', icon: 'plus', label: this.zoomInLabel() },
    { id: 'whole', testId: 'stars.whole', icon: 'square-square', label: this.wholeLabel() },
  ])
  protected readonly window = computed(() => this.own() ?? wholeSky(this.size()))
  protected readonly isEnlarged = computed(() => this.window().scale > 1.01)
  /** Where the selection is on the stage, in pixels. */
  protected readonly selectedAt = computed(() => {
    const point = this.pointOfStar(this.selected())
    if (point === null) return null
    const { x, y } = onScreen(this.window(), point, this.size())
    return `${Math.round(x)} ${Math.round(y)}`
  })

  constructor() {
    // Another sky starts whole.
    let last: StarSky | null = null
    effect(() => {
      const sky = this.sky()
      if (last !== null && last !== sky) this.own.set(null)
      last = sky
    })
    // Chosen with a button, a star may be out of sight.
    effect(() => {
      const point = this.pointOfStar(this.selected())
      if (point !== null) untracked(() => this.bringIntoSight(point))
    })
    effect(() => {
      // Whatever changes the drawing.
      this.sky()
      this.names()
      this.poleName()
      this.selected()
      this.size()
      this.window()
      this.ink()
      this.isHeld()
      untracked(() => this.paintSoon())
    })
    keepClearOfThePeek(this.stageFrame, this.selected, () => {
      const point = this.pointOfStar(this.selected())
      if (point === null) return null
      const { top } = this.stage().nativeElement.getBoundingClientRect()
      return top + onScreen(this.window(), point, this.size()).y
    })
    const destroyed = inject(DestroyRef)
    destroyed.onDestroy(() => {
      if (this.frame !== null) cancelAnimationFrame(this.frame)
      clearTimeout(this.wheelRest)
      clearTimeout(this.choice)
    })
    afterNextRender(() => this.start(destroyed))
  }

  protected take(action: string): void {
    if (action === 'zoomIn') this.zoom(ZOOM_STEP)
    else if (action === 'zoomOut') this.zoom(1 / ZOOM_STEP)
    else this.showWhole()
  }

  /** For a page that took away what had the focus. */
  focus(): void {
    this.stage().nativeElement.focus({ preventScroll: true })
  }

  protected showWhole(): void {
    this.own.set(null)
  }

  /** Towards the selected star, or the middle. */
  protected zoom(factor: number): void {
    const [stage, window] = [this.size(), this.window()]
    const point = this.pointOfStar(this.selected())
    this.own.set(
      point === null
        ? zoomed(window, factor, { x: stage.width / 2, y: stage.height / 2 }, stage)
        : centredOn(point, window.scale * factor, stage)
    )
  }

  protected press(event: KeyboardEvent): void {
    if (event.ctrlKey || event.metaKey || event.altKey) return
    const by = KEYS[event.key]
    if (by) this.own.set(moved(this.window(), by, this.size()))
    else if (event.key === '+') this.zoom(ZOOM_STEP)
    else if (event.key === '-') this.zoom(1 / ZOOM_STEP)
    else if (event.key === '0') this.showWhole()
    else return
    event.preventDefault()
  }

  /** One tap chooses, once it is clear that it is not the first of two. */
  protected tap(event: MouseEvent): void {
    if (this.wasDragged) return
    const [at, last] = [this.pointOf(event), this.lastTap]
    const isSecond =
      last !== null &&
      event.timeStamp - last.time < DOUBLE_TAP.time &&
      Math.hypot(at.x - last.x, at.y - last.y) < DOUBLE_TAP.distance
    clearTimeout(this.choice)
    this.lastTap = isSecond ? null : { ...at, time: event.timeStamp }
    if (isSecond) {
      this.own.set(zoomed(this.window(), DOUBLE_TAP.factor, at, this.size()))
      return
    }
    const sky = this.sky()
    const star = starAt(sky, at, this.window(), this.size())
    this.choice = setTimeout(() => {
      // In another sky it would be somebody else.
      if (this.sky() === sky) this.choose.emit(star)
    }, CHOICE_REST)
  }

  /** A pinch on a trackpad arrives as a wheel with Ctrl; a plain wheel scrolls the page. */
  protected wheel(event: WheelEvent): void {
    if (!event.ctrlKey) return
    event.preventDefault()
    this.isHeld.set(true)
    clearTimeout(this.wheelRest)
    this.wheelRest = setTimeout(() => this.isHeld.set(this.fingers.size > 0), WHEEL_REST)
    const factor = Math.exp(-event.deltaY / 100)
    this.own.set(zoomed(this.window(), factor, this.pointOf(event), this.size()))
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
    const [window, stage] = [this.window(), this.size()]
    if (other === undefined) {
      this.own.set(moved(window, { x: now.x - before.x, y: now.y - before.y }, stage))
      return
    }
    const [from, to] = [middle(before, other), middle(now, other)]
    const factor = distance(now, other) / Math.max(1, distance(before, other))
    const by = { x: to.x - from.x, y: to.y - from.y }
    this.own.set(moved(zoomed(window, factor, from, stage), by, stage))
  }

  protected release(event: PointerEvent): void {
    this.fingers.delete(event.pointerId)
    if (this.fingers.size > 0) return
    this.isHeld.set(false)
    // After the click that a drag with a mouse ends in. The next one may come without a pointer.
    setTimeout(() => (this.wasDragged = false))
  }

  private start(destroyed: DestroyRef): void {
    const stage = this.stage().nativeElement
    const page = stage.ownerDocument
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

    // A canvas keeps the colours it was painted with, whatever happens to the theme.
    const read = () => this.ink.set(readInk(this.probe().nativeElement))
    read()
    const themes = new MutationObserver(read)
    themes.observe(page.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'style'],
    })
    destroyed.onDestroy(() => themes.disconnect())
    const device = page.defaultView?.matchMedia?.('(prefers-color-scheme: dark)')
    device?.addEventListener('change', read)
    destroyed.onDestroy(() => device?.removeEventListener('change', read))
    // Words are measured with the fonts that are there.
    void page.fonts?.ready.then(read)
  }

  private paintSoon(): void {
    this.frame ??= requestAnimationFrame(() => {
      this.frame = null
      this.paint()
    })
  }

  private paint(): void {
    const [ink, stage, window, sky] = [this.ink(), this.size(), this.window(), this.sky()]
    const canvas = this.canvas().nativeElement
    const pen = canvas.getContext('2d')
    if (ink === null || pen === null) return
    const drawn = this.usable(sky, ink, stage, window) ?? this.draw(sky, ink, stage, window)
    const pixels = pixelsOf(canvas)
    fit(canvas, stage, pixels)
    pen.setTransform(pixels, 0, 0, pixels, 0, 0)
    pen.clearRect(0, 0, stage.width, stage.height)
    const ratio = window.scale / drawn.window.scale
    const spare = spareOf(stage)
    pen.drawImage(
      drawn.canvas,
      window.x - (drawn.window.x + spare.x) * ratio,
      window.y - (drawn.window.y + spare.y) * ratio,
      (stage.width + 2 * spare.x) * ratio,
      (stage.height + 2 * spare.y) * ratio
    )
    paintOver(pen, sky, this.names(), this.poleName(), this.selected(), ink, window, stage)
  }

  /** The last drawing, when it is of this very sky and good enough while a hand moves it. */
  private usable(sky: StarSky, ink: StarInk, stage: StarStage, window: StarWindow): Drawn | null {
    const { drawn } = this
    if (drawn?.sky !== sky || drawn.ink !== ink || drawn.stage !== stage) return null
    if (sameWindow(drawn.window, window)) return drawn
    if (!this.isHeld()) return null
    const ratio = window.scale / drawn.window.scale
    if (ratio > MOST_STRETCH || ratio < 1 / MOST_STRETCH) return null
    // It has to reach every edge that has some sky.
    const spare = spareOf(stage)
    const covers = (at: number, was: number, length: number, more: number) => {
      const start = at - (was + more) * ratio
      return start <= 0 && start + (length + 2 * more) * ratio >= length
    }
    const isEnough =
      covers(window.x, drawn.window.x, stage.width, spare.x) &&
      covers(window.y, drawn.window.y, stage.height, spare.y)
    return isEnough ? drawn : null
  }

  private draw(sky: StarSky, ink: StarInk, stage: StarStage, window: StarWindow): Drawn {
    const canvas =
      this.drawn?.canvas ?? this.canvas().nativeElement.ownerDocument.createElement('canvas')
    const spare = spareOf(stage)
    const whole = { width: stage.width + 2 * spare.x, height: stage.height + 2 * spare.y }
    const pixels = pixelsOf(canvas)
    fit(canvas, whole, pixels)
    const pen = canvas.getContext('2d')
    if (pen !== null) {
      pen.setTransform(pixels, 0, 0, pixels, 0, 0)
      pen.clearRect(0, 0, whole.width, whole.height)
      paintSky(pen, sky, ink, {
        window: { ...window, x: window.x + spare.x, y: window.y + spare.y },
        radius: rimRadius(stage, window.scale),
        stage: whole,
      })
    }
    this.drawn = { canvas, sky, ink, stage, window }
    return this.drawn
  }

  /** What was in the middle stays there. */
  private resize(size: StarStage): void {
    const before = this.size()
    if (before.width === size.width && before.height === size.height) return
    this.size.set(size)
    this.own.update((window) => {
      if (window === null) return null
      const radius = rimRadius(before, window.scale)
      const at = {
        x: (before.width / 2 - window.x) / radius,
        y: (before.height / 2 - window.y) / radius,
      }
      return centredOn(at, window.scale, size)
    })
  }

  private bringIntoSight(point: StarPoint): void {
    const [{ width, height }, window] = [this.size(), this.window()]
    const { x, y } = onScreen(window, point, this.size())
    const isSeen = x > width * 0.05 && x < width * 0.95 && y > height * 0.05 && y < height * 0.95
    // In the whole sky every star is in sight.
    if (isSeen || !this.isEnlarged()) return
    this.own.set(centredOn(point, window.scale, this.size()))
  }

  private pointOfStar(star: number | null): StarPoint | null {
    const { x, y } = this.sky()
    return star === null || star >= x.length ? null : { x: x[star], y: y[star] }
  }

  private pointOf({ clientX, clientY }: MouseEvent): StarPoint {
    const { left, top } = this.stage().nativeElement.getBoundingClientRect()
    return { x: clientX - left, y: clientY - top }
  }
}

function sameWindow(a: StarWindow, b: StarWindow): boolean {
  return a.scale === b.scale && a.x === b.x && a.y === b.y
}

function spareOf({ width, height }: StarStage): StarPoint {
  return { x: width * SPARE, y: height * SPARE }
}

function pixelsOf(canvas: HTMLCanvasElement): number {
  return Math.min(MOST_PIXELS, canvas.ownerDocument.defaultView?.devicePixelRatio || 1)
}

/** Setting the size of a canvas empties it, so only when it is another one. */
function fit(canvas: HTMLCanvasElement, { width, height }: StarStage, pixels: number): void {
  const [across, down] = [Math.round(width * pixels), Math.round(height * pixels)]
  if (canvas.width !== across) canvas.width = across
  if (canvas.height !== down) canvas.height = down
}

function middle(a: StarPoint, b: StarPoint): StarPoint {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
}

function distance(a: StarPoint, b: StarPoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y)
}
