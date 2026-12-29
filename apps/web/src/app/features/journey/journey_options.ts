import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import type { GrandparentBranch } from '@monkiroots/shared'
import type { JourneyChoice } from '../../domain/journey/journey_address'
import { RtCardComponent } from '../../shared/ui/card/card.component'
import {
  RtJourneyLegendComponent,
  type JourneyLegendEntry,
} from '../../shared/ui/journey/journey-legend.component'
import {
  RtSegmentedControlComponent,
  type Segment,
} from '../../shared/ui/segmented-control/segmented-control.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { JourneyTexts } from './journey_texts'

/** What the journey has behind "Más opciones", so that the drawing keeps its room. */
@Component({
  selector: 'app-journey-options',
  imports: [
    RtCardComponent,
    RtJourneyLegendComponent,
    RtSegmentedControlComponent,
    RtStackComponent,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-stack gap="sm">
      <rt-segmented-control
        testId="journey.look"
        [label]="'fan.view' | transloco"
        [options]="looks()"
        [value]="choice().look"
        (valueChange)="lookChange.emit($event)"
      />
      @if (choice().look === 'chart') {
        <rt-segmented-control
          testId="journey.river"
          [label]="'journey.river.mode' | transloco"
          [options]="rivers()"
          [value]="choice().river"
          (valueChange)="riverChange.emit($event)"
        />
      }
      @if (grandparents(); as grandparents) {
        <rt-segmented-control
          testId="journey.grandparent"
          [label]="'journey.branch' | transloco"
          [options]="grandparents"
          [value]="grandparent()"
          (valueChange)="grandparentChange.emit($event)"
        />
      }
      @if (choice().look === 'chart' && legend().length > 0) {
        <rt-card [label]="'journey.howToRead' | transloco">
          <rt-journey-legend [label]="'journey.legend' | transloco" [entries]="legend()" />
        </rt-card>
      }
    </rt-stack>
  `,
})
export class JourneyOptions {
  private readonly texts = inject(JourneyTexts)

  readonly choice = input.required<JourneyChoice>()
  readonly legend = input.required<readonly JourneyLegendEntry[]>()
  /** Nothing while the tree knows no grandparent to choose. */
  readonly grandparents = input.required<
    readonly Segment<GrandparentBranch | 'all'>[] | undefined
  >()
  readonly grandparent = input.required<GrandparentBranch | 'all'>()
  readonly lookChange = output<JourneyChoice['look']>()
  readonly riverChange = output<JourneyChoice['river']>()
  readonly grandparentChange = output<GrandparentBranch | 'all'>()

  protected readonly looks = computed(() => [
    { value: 'chart' as const, label: this.texts.key('journey.chart') },
    { value: 'table' as const, label: this.texts.key('fan.table') },
  ])
  protected readonly rivers = computed(() => [
    { value: 'share' as const, label: this.texts.key('journey.river.share') },
    { value: 'size' as const, label: this.texts.key('journey.river.size') },
  ])
}
