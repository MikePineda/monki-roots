import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  viewChild,
} from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import type { JourneyStep } from '../../core/tree/tree_view_models'
import type { JourneyNews } from '../../domain/journey/journey_news'
import type { JourneyRow } from '../../domain/journey/journey_row'
import { RtLegendMarkerComponent } from '../../shared/ui/legend-marker/legend-marker.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { JourneyTexts } from './journey_texts'

const ICONS = { appear: 'star', largest: 'users', left: 'route' } as const

/** The step in words: what the map and the river show, and what is new. */
@Component({
  selector: 'app-journey-story',
  imports: [
    RtLegendMarkerComponent,
    RtNoteComponent,
    RtStackComponent,
    RtTextDirective,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      #story
      tabindex="-1"
      data-testid="journey.story"
      [attr.aria-live]="isPlaying() ? 'off' : 'polite'"
    >
      <rt-stack gap="sm">
        <p rtText="lead" data-testid="journey.sentence">{{ sentence() }}</p>
        @for (item of news(); track item.kind) {
          @if (item.kind === 'legend') {
            <rt-legend-marker
              data-testid="journey.news"
              [heading]="'thread.legendTitle' | transloco"
              [text]="item.text"
            />
          } @else {
            <rt-note data-testid="journey.news" [icon]="icons[item.kind]" [text]="item.text" />
          }
        }
        @if (crossings(); as crossings) {
          <p rtText="label" data-testid="journey.crossings">{{ crossings }}</p>
        }
      </rt-stack>
    </div>
  `,
})
export class JourneyStory {
  private readonly texts = inject(JourneyTexts)
  private readonly story = viewChild.required<ElementRef<HTMLElement>>('story')

  readonly row = input.required<JourneyRow>()
  readonly happened = input.required<readonly JourneyNews[]>()
  readonly legendCutoffYear = input.required<number>()
  /** What the map draws; it can still be on its way. */
  readonly drawn = input<JourneyStep | undefined>()
  readonly isPlaying = input.required<boolean>()

  protected readonly icons = ICONS
  protected readonly sentence = computed(() =>
    [this.texts.known(this.row()), this.texts.born(this.row())].join(' ').trim()
  )
  protected readonly news = computed(() =>
    this.happened().map((news) => ({
      kind: news.kind,
      text: this.texts.news(news, this.legendCutoffYear()),
    }))
  )
  protected readonly crossings = computed(() => {
    const step = this.drawn()
    return step?.generation === this.row().generation && step.crossings > 0
      ? this.texts.counted('journey.crossings', step.crossings)
      : null
  })

  /** For a button that goes away with what it changed. */
  focus(): void {
    this.story().nativeElement.focus({ preventScroll: true })
  }
}
