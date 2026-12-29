import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal,
  viewChildren,
} from '@angular/core'
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco'
import { LanguageService } from '../../core/i18n/language.service'
import { PortraitStore } from '../../core/portrait/portrait.store'
import { TreeStore } from '../../core/tree/tree.store'
import type { AncestorLineView } from '../../core/tree/tree_view_models'
import type { HistoryEvent } from '../../domain/history/history_event'
import { threadRows, type ThreadRow } from '../../domain/thread/thread_rows'
import type { GrandparentSlot } from '../../domain/tree/grandparent_slot'
import { writtenPlacePhrase } from '../../domain/tree/written_place'
import { personPath } from '../../domain/address/person_path'
import { numberText } from '../../domain/number_text'
import { yearText } from '../../domain/year_text'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtLegendMarkerComponent } from '../../shared/ui/legend-marker/legend-marker.component'
import { RtRunningHeadComponent } from '../../shared/ui/running-head/running-head.component'
import { RtEventNoteComponent } from '../../shared/ui/thread/event-note.component'
import { RtThreadComponent } from '../../shared/ui/thread/thread.component'
import { RtThreadRowComponent } from '../../shared/ui/thread/thread-row.component'

/**
 * One line, person by person, from the viewer at the top to the oldest
 * ancestor. Each row leads to the page of its person. While they scroll, a line
 * at the top says which generation the reader has reached.
 */
@Component({
  selector: 'app-line-thread',
  imports: [
    RtButtonComponent,
    RtEventNoteComponent,
    RtLegendMarkerComponent,
    RtRunningHeadComponent,
    RtThreadComponent,
    RtThreadRowComponent,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-running-head
      data-testid="thread.position"
      [text]="'thread.position' | transloco: reached()"
      [after]="people().at(0)"
      [passes]="people()"
      [(position)]="position"
    >
      <button
        rt-button
        type="button"
        variant="text"
        data-testid="thread.toYou"
        (click)="people().at(0)?.reveal()"
      >
        {{ 'thread.toYou' | transloco }}
      </button>
    </rt-running-head>
    <ol
      rt-thread
      data-testid="thread.line"
      [label]="
        rows().at(-1)?.name
          ? ('thread.list' | transloco: { name: rows().at(-1)?.name })
          : ('thread.listHidden' | transloco)
      "
    >
      @for (row of rows(); track row.personId) {
        <li
          rt-thread-row
          data-testid="thread.person"
          [name]="$first ? ('thread.you' | transloco) : row.name || (row.placeholder | transloco)"
          [detail]="
            ($first && row.name ? row.name + ' · ' : '') +
            (row.years ? (row.years.key | transloco: row.years.params) : '') +
            placeOf(row)
          "
          [note]="
            $first
              ? ('thread.start' | transloco)
              : ('thread.step' | transloco: { generation: row.generation, kinship: row.kinship })
          "
          [branch]="slot()"
          [century]="row.century"
          [mark]="row.mark"
          [stretch]="row.stretch"
          [origin]="$first"
          [legendary]="row.legendary"
          [link]="linkTo(row.personId)"
          [portrait]="portraits.of(row.personId)"
        >
          @if (row.event; as event) {
            <rt-event-note
              data-testid="thread.event"
              [year]="event.year"
              [text]="event.title"
              [branch]="slot()"
              [century]="event.century"
              [legendary]="event.legendary"
            />
          }
          @if (row.opensLegend) {
            <rt-legend-marker
              data-testid="thread.legend"
              [heading]="'thread.legendTitle' | transloco"
              [text]="'thread.legendText' | transloco: { year: cutoff() }"
            />
          }
        </li>
      }
    </ol>
  `,
})
export class LineThread {
  private readonly store = inject(TreeStore)
  protected readonly portraits = inject(PortraitStore)
  private readonly transloco = inject(TranslocoService)
  private readonly language = inject(LanguageService).language

  readonly line = input.required<AncestorLineView>()
  /** The grandparent the line climbs through. */
  readonly slot = input.required<GrandparentSlot>()
  readonly history = input.required<readonly HistoryEvent[]>()
  readonly legendCutoffYear = input.required<number>()

  protected readonly rows = computed(() => threadRows(this.line(), this.history(), this.language()))
  protected readonly people = viewChildren(RtThreadRowComponent)
  /** The row at the top of the view, which is also its generation. */
  protected readonly position = signal(0)
  protected readonly reached = computed(() => ({
    generation: numberText(this.position(), this.language()),
    count: numberText(this.line().generations, this.language()),
  }))
  protected readonly cutoff = computed(() =>
    yearText({ year: this.legendCutoffYear(), isEstimate: false }, this.language())
  )

  /** " · Port Glimmer", in the language of the pipes around it. */
  protected placeOf({ birthPlace }: ThreadRow): string {
    const place = writtenPlacePhrase(birthPlace, this.language())
    if (place === null) return ''
    return ` · ${typeof place === 'string' ? place : this.transloco.translate(place.key, place.params)}`
  }

  /** Nothing for whoever exists on this device only: their row is plain. */
  protected linkTo(personId: string): string | undefined {
    return personPath(this.store.slug() ?? '', personId) ?? undefined
  }
}
