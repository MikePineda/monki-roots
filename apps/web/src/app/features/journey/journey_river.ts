import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import type { RiverMode } from '../../domain/journey/journey_address'
import { COLOURED_COUNTRIES, riverBands } from '../../domain/journey/journey_colours'
import type { JourneyRow } from '../../domain/journey/journey_row'
import { RtGenerationRiverComponent } from '../../shared/ui/journey/generation-river.component'
import {
  RtJourneyLegendComponent,
  type JourneyLegendEntry,
} from '../../shared/ui/journey/journey-legend.component'
import { RtSectionComponent } from '../../shared/ui/section/section.component'
import { RtSegmentedControlComponent } from '../../shared/ui/segmented-control/segmented-control.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { JourneyTexts } from './journey_texts'

/** Every generation as a column of its countries, and the one on screen marked. */
@Component({
  selector: 'app-journey-river',
  imports: [
    RtGenerationRiverComponent,
    RtJourneyLegendComponent,
    RtSectionComponent,
    RtSegmentedControlComponent,
    RtTextDirective,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-section [heading]="'journey.river.title' | transloco">
      <rt-segmented-control
        testId="journey.river"
        [label]="'journey.river.mode' | transloco"
        [options]="[
          { value: 'share', label: ('journey.river.share' | transloco) },
          { value: 'size', label: ('journey.river.size' | transloco) },
        ]"
        [value]="mode()"
        (valueChange)="modeChange.emit($event)"
      />
      <p rtText="label" data-testid="journey.riverHelp">
        {{ 'journey.river.help.' + mode() | transloco }}
      </p>
      <rt-generation-river
        data-testid="journey.columns"
        [columns]="columns()"
        [mode]="mode()"
        [current]="step()"
        [label]="'journey.river.label' | transloco"
        [keysLabel]="'journey.river.keys' | transloco"
        (choose)="stepChange.emit($event)"
      />
      <rt-journey-legend [label]="'journey.legend' | transloco" [entries]="legend()" />
    </rt-section>
  `,
})
export class JourneyRiver {
  private readonly texts = inject(JourneyTexts)

  readonly rows = input.required<readonly JourneyRow[]>()
  readonly countryCodes = input.required<readonly string[]>()
  readonly step = input.required<number>()
  readonly mode = input.required<RiverMode>()
  readonly stepChange = output<number>()
  readonly modeChange = output<RiverMode>()

  protected readonly columns = computed(() =>
    this.rows().map((row) => ({ bands: riverBands(row, this.countryCodes()) }))
  )
  protected readonly legend = computed<JourneyLegendEntry[]>(() => {
    const codes = this.countryCodes()
    return [
      ...codes.slice(0, COLOURED_COUNTRIES).map((code, at) => ({
        mark: (at + 1) as 1 | 2 | 3 | 4 | 5,
        label: this.texts.country(code),
      })),
      ...(codes.length > COLOURED_COUNTRIES
        ? [{ mark: 'other' as const, label: this.texts.key('journey.mark.other') }]
        : []),
      { mark: 'unknown', label: this.texts.key('journey.mark.unknown') },
    ]
  })
}
