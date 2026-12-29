import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  afterRenderEffect,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core'
import { COUNTRY_FILLS, type CountryTone } from './country-tones'
import { drawnColumns, pitchOf, scrolledTo, stacked } from './river-columns'

/** A generation: its persons in each band, always in the same order of bands. */
export interface RiverColumn {
  bands: readonly { tone: CountryTone; count: number }[]
}

/** Pixels. */
const HEIGHT = 116
/** So that a generation of two persons is still there next to one of a thousand. */
const LEAST_HEIGHT = 3
const GAP = 2
const LABEL_EVERY = 5

let created = 0

/**
 * The generations side by side, 1 for the first, each a stack of bands by country. In
 * `share` all are as high and show the proportions; in `size` the height is the number of
 * persons. The strip scrolls sideways and draws only what is near the view, however many
 * there are. Tapping a column or an arrow key asks for another one (`choose`).
 */
@Component({
  selector: 'rt-generation-river',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block min-w-0 rounded-md bg-surface-1 p-1' },
  template: `
    <div
      #stage
      data-river-stage
      role="application"
      tabindex="0"
      class="ring-inside cursor-pointer overflow-x-auto scroll-smooth rounded-md bg-surface-0 pt-1 motion-reduce:scroll-auto"
      [attr.aria-label]="keysLabel()"
      (scroll)="left.set(stage.scrollLeft)"
      (keydown)="press($event)"
      (click)="tap($event)"
    >
      <div #strip class="relative" [style.width.px]="width()">
        <svg
          role="img"
          class="block"
          [attr.width]="width()"
          [attr.height]="height"
          [attr.aria-label]="label()"
        >
          <pattern
            [id]="hatch"
            width="5"
            height="5"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <path class="stroke-hairline-strong" d="M1 0v5" stroke-width="1.4" />
          </pattern>
          @for (column of drawn(); track column.at) {
            <g [attr.data-column]="column.at + 1">
              @for (band of column.bands; track band.tone) {
                @if (band.tone === 'unknown') {
                  <rect
                    data-band="unknown"
                    [attr.fill]="'url(#' + hatch + ')'"
                    [attr.x]="column.x"
                    [attr.y]="band.y"
                    [attr.width]="pitch() - gap"
                    [attr.height]="band.height"
                  />
                } @else {
                  <rect
                    [attr.class]="fills[band.tone]"
                    [attr.data-band]="band.tone"
                    [attr.x]="column.x"
                    [attr.y]="band.y"
                    [attr.width]="pitch() - gap"
                    [attr.height]="band.height"
                  />
                }
              }
            </g>
          }
          <rect
            data-current
            class="fill-none stroke-accent"
            y="1.5"
            stroke-width="3"
            [attr.x]="(current() - 1) * pitch() + 1.5"
            [attr.width]="pitch() - 3"
            [attr.height]="height - 3"
          />
        </svg>
        <div class="type-caption relative h-[1.6lh] text-ink-2" aria-hidden="true">
          @for (label of labels(); track label.text) {
            <span
              class="absolute top-0 flex justify-center"
              [style.left.px]="label.x"
              [style.width.px]="pitch()"
              >{{ label.text }}</span
            >
          }
        </div>
      </div>
    </div>
  `,
})
export class RtGenerationRiverComponent {
  readonly columns = input.required<readonly RiverColumn[]>()
  readonly mode = input.required<'share' | 'size'>()
  /** The marked generation, from 1. It is kept in sight. */
  readonly current = input.required<number>()
  /** What the drawing shows, and where the same is in words. */
  readonly label = input.required<string>()
  /** What the keys do. */
  readonly keysLabel = input.required<string>()
  /** A generation, from 1. */
  readonly choose = output<number>()

  private readonly stage = viewChild.required<ElementRef<HTMLElement>>('stage')
  private readonly strip = viewChild.required<ElementRef<HTMLElement>>('strip')
  protected readonly hatch = `rt-river-hatch-${++created}`
  protected readonly fills = COUNTRY_FILLS
  protected readonly height = HEIGHT
  protected readonly gap = GAP

  private readonly viewport = signal(390)
  protected readonly left = signal(0)
  protected readonly pitch = computed(() => pitchOf(this.columns().length, this.viewport()))
  protected readonly width = computed(() => this.columns().length * this.pitch())

  private readonly totals = computed(() =>
    this.columns().map(({ bands }) => bands.reduce((sum, { count }) => sum + count, 0))
  )
  private readonly largest = computed(() =>
    this.totals().reduce((largest, total) => Math.max(largest, total), 1)
  )
  protected readonly drawn = computed(() => {
    const [columns, pitch, totals] = [this.columns(), this.pitch(), this.totals()]
    const { from, to } = drawnColumns(columns.length, pitch, this.viewport(), this.left())
    return columns.slice(from, to).map(({ bands }, index) => {
      const at = from + index
      const size = Math.max(LEAST_HEIGHT, (totals[at] / this.largest()) * HEIGHT)
      const height = this.mode() === 'share' ? HEIGHT : size
      return { at, x: at * pitch + GAP / 2, bands: stacked(bands, height, HEIGHT) }
    })
  })
  /** The first and every fifth. */
  protected readonly labels = computed(() =>
    this.drawn()
      .filter(({ at }) => at === 0 || (at + 1) % LABEL_EVERY === 0)
      .map(({ at }) => ({ text: at + 1, x: at * this.pitch() }))
  )

  constructor() {
    const destroyed = inject(DestroyRef)
    afterNextRender(() => {
      const stage = this.stage().nativeElement
      const measure = () => {
        if (stage.clientWidth > 0) this.viewport.set(stage.clientWidth)
      }
      measure()
      if (typeof ResizeObserver === 'undefined') return
      const observer = new ResizeObserver(measure)
      observer.observe(stage)
      destroyed.onDestroy(() => observer.disconnect())
    })
    // Not when the reader scrolls: the strip stays where they left it until the next step.
    afterRenderEffect(() => {
      const [at, count] = [this.current() - 1, this.columns().length]
      const [pitch, viewport] = [this.pitch(), this.viewport()]
      const stage = this.stage().nativeElement
      const next = scrolledTo(at, count, pitch, viewport, stage.scrollLeft)
      if (next !== stage.scrollLeft) stage.scrollLeft = next
    })
  }

  protected tap(event: MouseEvent): void {
    const { left } = this.strip().nativeElement.getBoundingClientRect()
    this.ask(Math.floor((event.clientX - left) / this.pitch()) + 1)
  }

  protected press(event: KeyboardEvent): void {
    if (event.ctrlKey || event.metaKey || event.altKey) return
    const last = this.columns().length
    const to = {
      ...{ ArrowRight: this.current() + 1, ArrowLeft: this.current() - 1 },
      ...{ Home: 1, End: last },
    }[event.key]
    if (to === undefined) return
    event.preventDefault()
    this.ask(to)
  }

  private ask(generation: number): void {
    const isThere = generation >= 1 && generation <= this.columns().length
    if (isThere && generation !== this.current()) this.choose.emit(generation)
  }
}
