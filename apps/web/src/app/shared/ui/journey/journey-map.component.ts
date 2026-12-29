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
  signal,
  untracked,
  viewChild,
} from '@angular/core'
import { isDesktopWide } from '../breakpoint/desktop-width'
import { MAP_PLATE_IN_THE_PAGE, STAGE_IN_THE_PAGE } from '../stage-frame/stage-plate'
import { movePath, type MapWorld } from '../world-map/map-marks'
import { MOVE_WIDTHS, type MapWeight } from '../world-map/map-tones'
import { framed, type MapBox, type MapSize, type MapWindow } from '../world-map/map-window'
import { COUNTRY_DOTS, type CountryTone } from './country-tones'
import { GLIDE_MS, glided } from './map-glide'

type Point = readonly [x: number, y: number]

/** A place with somebody of the step, on the plane of the world. */
export interface JourneyDot {
  point: Point
  tone: Exclude<CountryTone, 'unknown'>
  size: 1 | 2 | 3
}

/** From the birthplace of parents to the one of their children. */
export interface JourneyLine {
  from: Point
  to: Point
  weight: MapWeight
}

/** Pixels across, whatever the scale. */
const DOT_SIZES: Record<JourneyDot['size'], number> = { 1: 8, 2: 12, 3: 17 }
const DOT_BEFORE = 8

let created = 0

/**
 * One step of a journey on the map of the world: where its persons were born, where those
 * of the step before were, and the lines between two countries. It frames itself around all
 * of them and glides there from the last view, or jumps when `still`. Nothing on it can be
 * pressed, so it has no buttons and no whole screen: `label` says what the page has in words. Every size of dot is one path, so a
 * thousand places cost no more than ten.
 *
 * It stands on a plate. `rtJourneyWords` says under it what moves; `rtJourneyLegend` is a strip
 * at the foot of the plate on a desktop.
 */
@Component({
  selector: 'rt-journey-map',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: STAGE_IN_THE_PAGE },
  template: `
    <div [class]="plate">
      <div
        #stage
        data-journey-stage
        class="h-[clamp(13rem,28dvh,26rem)] overflow-hidden rounded-md bg-surface-0 desktop:h-auto desktop:min-h-72 desktop:flex-1"
      >
        <svg role="img" class="block size-full select-none" [attr.aria-label]="label()">
          <defs>
            <marker
              markerWidth="5.2"
              markerHeight="5.2"
              refX="8"
              refY="5"
              orient="auto"
              viewBox="-1.5 -1.5 13 13"
              [id]="tip"
            >
              <path
                class="fill-ink-1 stroke-surface-0"
                d="M0 0l10 5-10 5z"
                paint-order="stroke"
                stroke-width="2.4"
              />
            </marker>
          </defs>
          <g stroke-linejoin="round" [attr.transform]="transform()">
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
              <path [attr.d]="countries()" />
            </g>
            <!-- A dot is a line without length: its size is one width for all of them. -->
            <g class="fill-none" stroke-linecap="round">
              <path
                class="stroke-hairline-strong"
                [attr.d]="beforePath()"
                [attr.stroke-width]="unit() * beforeSize"
              />
              <path
                data-before
                class="stroke-surface-0"
                [attr.d]="beforePath()"
                [attr.stroke-width]="unit() * (beforeSize - 3)"
              />
              @for (line of curves(); track line.key) {
                <path
                  class="stroke-surface-0"
                  [attr.d]="line.path"
                  [attr.stroke-width]="unit() * (line.width + 3)"
                />
                <path
                  data-line
                  class="stroke-ink-1"
                  [attr.d]="line.path"
                  [attr.stroke-width]="unit() * line.width"
                  [attr.marker-end]="'url(#' + tip + ')'"
                />
              }
              @for (group of groups(); track group.key) {
                <path
                  class="stroke-surface-0"
                  [attr.d]="group.path"
                  [attr.stroke-width]="unit() * (group.width + 3)"
                />
                <path
                  [attr.class]="group.colour"
                  [attr.d]="group.path"
                  [attr.stroke-width]="unit() * group.width"
                  [attr.data-dots]="group.count"
                  [attr.data-tone]="group.tone"
                />
              }
            </g>
          </g>
        </svg>
      </div>
      <!-- Room for three lines at all times: a slider below stays under the finger that moves it. -->
      <div class="min-h-[4.5rem] px-3 pt-2 pb-1 desktop:min-h-12 desktop:px-1 desktop:py-0">
        <ng-content select="[rtJourneyWords]" />
      </div>
      @if (isDesktop()) {
        <ng-content select="[rtJourneyLegend]" />
      }
    </div>
  `,
})
export class RtJourneyMapComponent {
  readonly world = input.required<MapWorld>()
  readonly dots = input.required<readonly JourneyDot[]>()
  /** The places of the step before. */
  readonly before = input<readonly Point[]>([])
  readonly lines = input<readonly JourneyLine[]>([])
  /** Without the glide, for whoever asks for less motion. */
  readonly still = input(false)
  readonly label = input.required<string>()

  private readonly stage = viewChild.required<ElementRef<HTMLElement>>('stage')
  protected readonly tip = `rt-journey-tip-${++created}`
  protected readonly beforeSize = DOT_BEFORE
  protected readonly plate = MAP_PLATE_IN_THE_PAGE
  protected readonly isDesktop = isDesktopWide()

  private readonly size = signal<MapSize>({ width: 390, height: 300 })
  private readonly home = computed(() => {
    const points = [
      ...this.dots().map(({ point }) => point),
      ...this.before(),
      ...this.lines().flatMap(({ from, to }) => [from, to]),
    ]
    // Nobody with a place: it stays where it is instead of showing the whole world.
    return points.length === 0 ? null : framed([boxAround(points)], this.size(), this.world())
  })
  private readonly shown = signal<MapWindow | null>(null)
  protected readonly window = computed(() => this.shown() ?? framed([], this.size(), this.world()))
  /** One pixel, in units of the drawing. */
  protected readonly unit = computed(() => 1 / this.window().scale)
  protected readonly transform = computed(() => {
    const { scale, x, y } = this.window()
    return `translate(${x} ${y}) scale(${scale})`
  })

  protected readonly countries = computed(() =>
    this.world()
      .countries.map(({ path }) => path ?? '')
      .join('')
  )
  protected readonly beforePath = computed(() => this.before().map(dotAt).join(''))
  protected readonly curves = computed(() =>
    this.lines().map(({ from, to, weight }) => ({
      ...{ key: `${from.join()} ${to.join()}`, path: movePath(from, to) },
      width: MOVE_WIDTHS[weight],
    }))
  )
  /** The largest first, so a small one is never under it. */
  protected readonly groups = computed(() =>
    ([3, 2, 1] as const).flatMap((size) => {
      const dots = this.dots().filter((dot) => dot.size === size)
      return [...new Set(dots.map(({ tone }) => tone))].map((tone) => {
        const points = dots.filter((dot) => dot.tone === tone).map(({ point }) => point)
        return {
          ...{ key: `${size} ${tone}`, tone, colour: COUNTRY_DOTS[tone], width: DOT_SIZES[size] },
          ...{ path: points.map(dotAt).join(''), count: points.length },
        }
      })
    })
  )

  private frame = 0

  constructor() {
    effect(() => {
      const [home, isStill] = [this.home(), this.still()]
      if (home !== null) untracked(() => this.goTo(home, isStill))
    })
    const destroyed = inject(DestroyRef)
    destroyed.onDestroy(() => cancelAnimationFrame(this.frame))
    afterNextRender(() => {
      const stage = this.stage().nativeElement
      const measure = () => {
        const { clientWidth: width, clientHeight: height } = stage
        const before = this.size()
        if (width === 0 || height === 0) return
        if (width === before.width && height === before.height) return
        // Another size of the screen is no step: it is there at once.
        this.shown.set(null)
        this.size.set({ width, height })
      }
      measure()
      if (typeof ResizeObserver === 'undefined') return
      const observer = new ResizeObserver(measure)
      observer.observe(stage)
      destroyed.onDestroy(() => observer.disconnect())
    })
  }

  private goTo(home: MapWindow, isStill: boolean): void {
    cancelAnimationFrame(this.frame)
    const from = this.shown()
    if (from === null || isStill) return this.shown.set(home)
    let start: number | null = null
    const move = (now: number) => {
      start ??= now
      const progress = (now - start) / GLIDE_MS
      this.shown.set(glided(from, home, progress, this.size()))
      if (progress < 1) this.frame = requestAnimationFrame(move)
    }
    this.frame = requestAnimationFrame(move)
  }
}

function dotAt([x, y]: Point): string {
  return `M${x} ${y}h0`
}

function boxAround(points: readonly Point[]): MapBox {
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity]
  for (const [x, y] of points) {
    left = Math.min(left, x)
    right = Math.max(right, x)
    top = Math.min(top, y)
    bottom = Math.max(bottom, y)
  }
  return [left, top, right, bottom]
}
