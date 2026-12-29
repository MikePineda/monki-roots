import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import type { JourneyRow } from '../../domain/journey/journey_row'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtIconComponent } from '../../shared/ui/icon/icon.component'
import { RtYearSliderComponent } from '../../shared/ui/year-slider/year-slider.component'
import { JourneyTexts } from './journey_texts'

/** Long enough to read the news of a step and see its map. */
const PLAY_STEP_MS = 2200

/** One generation back or forth, any of them with the slider, or all of them one by one. */
@Component({
  selector: 'app-journey-controls',
  imports: [RtButtonComponent, RtIconComponent, RtYearSliderComponent, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-year-slider
      size="title"
      low
      data-testid="journey.slider"
      [label]="'journey.step' | transloco"
      [min]="1"
      [max]="rows().length"
      [position]="step()"
      [text]="texts.title(rows()[step() - 1])"
      [minText]="texts.relatives(1)"
      [maxText]="'journey.generation' | transloco: { generation: texts.number(rows().length) }"
      [stepsLabel]="'journey.steps' | transloco"
      [steps]="steps()"
      (positionChange)="move($event)"
    >
      <!-- It only starts by hand, so it is there also for whoever asks for less motion. -->
      <button
        rt-button
        rtSliderAction
        type="button"
        variant="step"
        data-testid="journey.play"
        (click)="isPlaying() ? stop() : play()"
      >
        <rt-icon
          [name]="isPlaying() ? 'pause' : 'play'"
          [label]="(isPlaying() ? 'journey.pause' : 'journey.play') | transloco"
        />
      </button>
    </rt-year-slider>
  `,
})
export class JourneyControls {
  protected readonly texts = inject(JourneyTexts)

  readonly rows = input.required<readonly JourneyRow[]>()
  /** From 1. */
  readonly step = input.required<number>()
  readonly stepChange = output<number>()
  /** Whether it is walking by itself. */
  readonly playingChange = output<boolean>()

  protected readonly isPlaying = signal(false)
  private timer: ReturnType<typeof setInterval> | undefined

  protected readonly steps = computed(() => [
    {
      years: -1,
      label: this.texts.key('journey.nearer'),
      name: this.texts.key('journey.nearerName'),
    },
    {
      years: 1,
      label: this.texts.key('journey.farther'),
      name: this.texts.key('journey.fartherName'),
    },
  ])

  constructor() {
    inject(DestroyRef).onDestroy(() => clearInterval(this.timer))
  }

  /** By hand: whoever takes a step wants to look at it. */
  protected move(step: number): void {
    this.stop()
    this.stepChange.emit(step)
  }

  /** From here on, or from the start when there is nothing farther. */
  protected play(): void {
    if (this.rows().length < 2) return
    this.isPlaying.set(true)
    this.playingChange.emit(true)
    this.stepChange.emit(this.step() >= this.rows().length ? 1 : this.step() + 1)
    this.timer = setInterval(() => this.advance(), PLAY_STEP_MS)
  }

  /** Also for the page, when a step is chosen somewhere else. */
  stop(): void {
    clearInterval(this.timer)
    if (!this.isPlaying()) return
    this.isPlaying.set(false)
    this.playingChange.emit(false)
  }

  private advance(): void {
    const next = this.step() + 1
    if (next > this.rows().length) return this.stop()
    this.stepChange.emit(next)
    if (next === this.rows().length) this.stop()
  }
}
