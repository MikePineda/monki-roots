import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { prefersReducedMotion } from '../../core/motion_preference'
import type { OriginsSummary } from '../../core/tree/tree_view_models'
import { centuryText } from '../../domain/century'
import { centuryAt, sliderPosition } from '../../domain/origins/origins_period'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtIconComponent } from '../../shared/ui/icon/icon.component'
import { RtYearSliderComponent } from '../../shared/ui/year-slider/year-slider.component'

/** Long enough to look at each map. */
const PLAY_STEP_MS = 1400

/** Slides over the centuries with a birth, or goes through them one by one. */
@Component({
  selector: 'app-century-chooser',
  imports: [RtButtonComponent, RtIconComponent, RtYearSliderComponent, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-year-slider
      size="title"
      low
      data-testid="map.slider"
      [label]="'map.century' | transloco"
      [min]="0"
      [max]="last()"
      [position]="position()"
      [text]="text(century())"
      [minText]="'map.allShort' | transloco"
      [maxText]="text(centuryAt(last()))"
      [stepsLabel]="'map.steps' | transloco"
      [steps]="steps()"
      (positionChange)="move($event)"
    >
      <!-- Without motion the step buttons do the same: one century for each press. -->
      @if (!isStill()) {
        <button
          rt-button
          rtSliderAction
          type="button"
          variant="step"
          data-testid="map.play"
          (click)="isPlaying() ? stop() : play()"
        >
          <rt-icon
            [name]="isPlaying() ? 'pause' : 'play'"
            [label]="(isPlaying() ? 'map.pause' : 'map.play') | transloco"
          />
        </button>
      }
    </rt-year-slider>
  `,
})
export class CenturyChooser {
  private readonly texts = inject(PhraseTexts)

  readonly summary = input.required<OriginsSummary>()
  /** `null` is all of them. */
  readonly century = input.required<number | null>()
  readonly centuryChange = output<number | null>()
  /** Whether it is going through the centuries by itself. */
  readonly playingChange = output<boolean>()

  protected readonly isStill = prefersReducedMotion()
  protected readonly isPlaying = signal(false)
  private timer: ReturnType<typeof setInterval> | undefined

  protected readonly last = computed(() => this.summary().centuries.length)
  protected readonly position = computed(() => sliderPosition(this.summary(), this.century()))
  protected readonly steps = computed(() => [
    { years: -1, label: this.texts.key('map.earlier'), name: this.texts.key('map.earlierName') },
    { years: 1, label: this.texts.key('map.later'), name: this.texts.key('map.laterName') },
  ])

  constructor() {
    effect(() => {
      if (this.isStill()) this.stop()
    })
    inject(DestroyRef).onDestroy(() => clearInterval(this.timer))
  }

  protected centuryAt(position: number): number | null {
    return centuryAt(this.summary(), position)
  }

  protected text(century: number | null): string {
    const language = this.texts.language()
    return century === null
      ? this.texts.key('map.all')
      : this.texts.key('timeline.century', { century: centuryText(century, language) })
  }

  /** By hand: whoever takes the slider wants to look at one century. */
  protected move(position: number): void {
    this.stop()
    this.centuryChange.emit(this.centuryAt(position))
  }

  /** From the chosen century, or from the first one when there is nothing after it. */
  protected play(): void {
    this.isPlaying.set(true)
    this.playingChange.emit(true)
    this.centuryChange.emit(
      this.centuryAt(this.position() === this.last() ? 1 : this.position() + 1)
    )
    this.timer = setInterval(() => this.advance(), PLAY_STEP_MS)
  }

  protected stop(): void {
    clearInterval(this.timer)
    if (!this.isPlaying()) return
    this.isPlaying.set(false)
    this.playingChange.emit(false)
  }

  private advance(): void {
    const next = this.position() + 1
    if (next > this.last()) return this.stop()
    this.centuryChange.emit(this.centuryAt(next))
    if (next === this.last()) this.stop()
  }
}
