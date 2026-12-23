import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  input,
  linkedSignal,
  output,
} from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { lastValue } from '../../core/last_value'
import { TreeStore } from '../../core/tree/tree.store'
import { SKY_PAGE } from '../../domain/sky/sky_page_size'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { RtYearSliderComponent } from '../../shared/ui/year-slider/year-slider.component'
import { ConstellationPart } from './constellation_part'
import { SkyTexts } from './sky_texts'

/** The list follows the finger when it rests. */
const REST_MS = 300
/** With fewer generations the list is short enough to read down. */
const LEAST_RANGE = 3
const FAR_STEP = 10

/** The open group of the table: its persons from a generation on, the nearest first. */
@Component({
  selector: 'app-constellation-panel',
  imports: [
    ConstellationPart,
    RtButtonComponent,
    RtStackComponent,
    RtTextDirective,
    RtYearSliderComponent,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-stack gap="sm">
      @if (starts(); as starts) {
        <p rtText="label">{{ starts }}</p>
      }
      @if (deepest() - nearest() >= leastRange) {
        <rt-year-slider
          data-testid="sky.from"
          size="title"
          [label]="'sky.fromLabel' | transloco"
          [min]="nearest()"
          [max]="deepest()"
          [position]="position()"
          [text]="texts.key('sky.from', { generation: texts.number(position()) })"
          [minText]="texts.number(nearest())"
          [maxText]="texts.number(deepest())"
          [stepsLabel]="'sky.steps' | transloco"
          [steps]="steps()"
          (positionChange)="slide($event)"
        />
      }
      @if (shown(); as shown) {
        <p rtText="label" aria-live="polite" data-testid="sky.count">
          {{ texts.counted('sky.persons', shown.total) }}
        </p>
      }
      <rt-stack gap="none">
        @for (part of parts(); track part.page) {
          <app-constellation-part
            [constellation]="constellation()"
            [generation]="from()"
            [page]="part.page"
            [label]="part.label"
            [takesFocus]="part.page === asked()"
          />
        }
      </rt-stack>
      @if (parts().length < pagesInAll()) {
        <rt-stack direction="row">
          <button rt-button type="button" data-testid="sky.more" (click)="more()">
            {{ 'lineEnds.more' | transloco }}
          </button>
        </rt-stack>
      }
    </rt-stack>
  `,
})
export class ConstellationPanel {
  protected readonly texts = inject(SkyTexts)
  private readonly store = inject(TreeStore)

  /** 0 for the nearest, who belong to none. */
  readonly constellation = input.required<number>()
  readonly nearest = input.required<number>()
  readonly deepest = input.required<number>()
  /** Who its head is, in a sentence; empty for the nearest. */
  readonly starts = input.required<string>()
  /** From the address, which can ask for anything. */
  readonly generation = input.required<number | null>()
  readonly pages = input.required<number>()

  readonly generationChange = output<number | null>()
  readonly pagesChange = output<number>()

  protected readonly leastRange = LEAST_RANGE
  protected readonly from = computed(() =>
    Math.min(this.deepest(), Math.max(this.nearest(), this.generation() ?? 0))
  )
  /** Where the finger is, before the list follows. */
  protected readonly position = linkedSignal(() => this.from())
  private rest: ReturnType<typeof setTimeout> | undefined

  private readonly answer = this.store.skyPersons(() => ({
    ...{ constellation: this.constellation(), generation: this.from(), page: 0 },
  }))
  protected readonly shown = lastValue(this.answer)
  private readonly total = computed(() => this.shown()?.total ?? 0)
  /** The page the button just opened; none on arrival. */
  protected readonly asked = linkedSignal<string, number | null>({
    source: () => `${this.constellation()} ${this.from()}`,
    computation: () => null,
  })

  protected readonly pagesInAll = computed(() => Math.ceil(this.total() / SKY_PAGE))
  protected readonly parts = computed(() =>
    Array.from({ length: Math.min(this.pages(), this.pagesInAll()) }, (_, page) => ({
      page,
      label: this.texts.key('lineEnds.part', {
        from: this.texts.number(page * SKY_PAGE + 1),
        to: this.texts.number(Math.min((page + 1) * SKY_PAGE, this.total())),
      }),
    }))
  )
  protected readonly steps = computed(() => {
    const isLong = this.deepest() - this.nearest() > FAR_STEP
    return (isLong ? [-FAR_STEP, -1, 1, FAR_STEP] : [-1, 1]).map((years) => {
      const count = Math.abs(years)
      return {
        years,
        label: `${years < 0 ? '−' : '+'}${count}`,
        name: this.texts.counted(years < 0 ? 'sky.nearer' : 'sky.farther', count),
      }
    })
  })

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.rest))
  }

  protected slide(position: number): void {
    this.position.set(position)
    clearTimeout(this.rest)
    this.rest = setTimeout(
      () => this.generationChange.emit(position === this.nearest() ? null : position),
      REST_MS
    )
  }

  protected more(): void {
    const next = this.parts().length
    this.asked.set(next)
    this.pagesChange.emit(next + 1)
  }
}
