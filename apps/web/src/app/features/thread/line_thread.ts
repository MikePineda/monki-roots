import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { LanguageService } from '../../core/i18n/language.service'
import { TreeStore } from '../../core/tree/tree.store'
import type { AncestorLineView } from '../../core/tree/tree_view_models'
import type { HistoryEvent } from '../../domain/history/history_event'
import { threadRows } from '../../domain/thread/thread_rows'
import type { GrandparentSlot } from '../../domain/tree/grandparent_slot'
import { personPath } from '../../domain/address/tree_path'
import { yearText } from '../../domain/year_text'
import { RtLegendMarkerComponent } from '../../shared/ui/legend-marker/legend-marker.component'
import { RtEventNoteComponent } from '../../shared/ui/thread/event-note.component'
import { RtThreadComponent } from '../../shared/ui/thread/thread.component'
import { RtThreadRowComponent } from '../../shared/ui/thread/thread-row.component'

/**
 * One line, person by person, from the viewer at the top to the oldest
 * ancestor. Each row leads to the page of its person.
 */
@Component({
  selector: 'app-line-thread',
  imports: [
    RtEventNoteComponent,
    RtLegendMarkerComponent,
    RtThreadComponent,
    RtThreadRowComponent,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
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
          [name]="
            $first
              ? ('thread.you' | transloco)
              : row.name || ((row.living ? 'thread.living' : 'thread.unnamed') | transloco)
          "
          [detail]="
            ($first && row.name ? row.name + ' · ' : '') +
            (row.years.key | transloco: row.years.params) +
            (row.birthPlace ? ' · ' + row.birthPlace : '')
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
  private readonly language = inject(LanguageService).language

  readonly line = input.required<AncestorLineView>()
  /** The grandparent the line climbs through. */
  readonly slot = input.required<GrandparentSlot>()
  readonly history = input.required<readonly HistoryEvent[]>()
  readonly legendCutoffYear = input.required<number>()

  protected readonly rows = computed(() => threadRows(this.line(), this.history(), this.language()))
  protected readonly cutoff = computed(() =>
    yearText({ year: this.legendCutoffYear(), isEstimate: false }, this.language())
  )

  protected linkTo(personId: string): string {
    return personPath(this.store.slug() ?? '', personId)
  }
}
