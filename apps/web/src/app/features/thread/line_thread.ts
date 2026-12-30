import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
  viewChildren,
} from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { PortraitStore } from '../../core/portrait/portrait.store'
import { TreeStore } from '../../core/tree/tree.store'
import type { AncestorLineView } from '../../core/tree/tree_view_models'
import type { HistoryEvent } from '../../domain/history/history_event'
import { threadRows, type ThreadRow } from '../../domain/thread/thread_rows'
import { foldPath, type PathFold } from '../../domain/tree/folded_path'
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
import { RtThreadGapComponent } from '../../shared/ui/thread/thread-gap.component'
import { RtThreadRowComponent } from '../../shared/ui/thread/thread-row.component'

/** The viewer, their first three generations and the oldest one stay in sight. */
const FOLD: PathFold = { first: 4, last: 1, fewestFolded: 3 }

/**
 * One line, person by person, from the viewer at the top to the oldest
 * ancestor. Each row leads to the page of its person. The middle of a long one is folded
 * into one row, which says how many it holds. While they scroll, a line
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
    RtThreadGapComponent,
    RtThreadRowComponent,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-running-head
      inCard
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
      @for (row of shownRows(); track row.personId) {
        <li
          rt-thread-row
          data-testid="thread.person"
          [number]="
            row.generation === 0 && !store.speaksOfTheTree()
              ? ('thread.you' | transloco)
              : numbered(row.generation)
          "
          [numberLabel]="
            row.generation === 0
              ? row.name
                ? ('thread.you' | transloco)
                : undefined
              : ('thread.generation' | transloco: { generation: numbered(row.generation) })
          "
          [name]="row.name || ((row.generation === 0 ? 'thread.you' : row.placeholder) | transloco)"
          [detail]="detailOf(row)"
          [note]="placeOf(row)"
          [branch]="slot()"
          [origin]="row.generation === 0"
          [legendary]="row.legendary"
          [link]="linkTo(row.personId)"
          [portrait]="portraits.of(row.personId)"
        >
          <!-- What happened between two persons is not told over the fold that hides one. -->
          @if (row.event && !row.afterFold) {
            <rt-event-note
              data-testid="thread.event"
              [year]="row.event.year"
              [text]="row.event.title"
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
        @if (folded().length > 0 && $index === lastBeforeFold) {
          <li
            rt-thread-gap
            data-testid="thread.fold"
            [label]="
              whole()
                ? ('thread.showLess' | transloco)
                : ('thread.showAll' | transloco: { count: numbered(folded().length) })
            "
            [expanded]="whole()"
            (press)="wholeChange.emit(!whole())"
          ></li>
        }
      }
    </ol>
  `,
})
export class LineThread {
  private readonly store = inject(TreeStore)
  protected readonly portraits = inject(PortraitStore)
  private readonly texts = inject(PhraseTexts)

  readonly line = input.required<AncestorLineView>()
  /** The grandparent the line climbs through. */
  readonly slot = input.required<GrandparentSlot>()
  readonly history = input.required<readonly HistoryEvent[]>()
  readonly legendCutoffYear = input.required<number>()
  /** Everybody, instead of the ends of a long line. */
  readonly whole = input.required<boolean>()
  readonly wholeChange = output<boolean>()

  protected readonly lastBeforeFold = FOLD.first - 1
  protected readonly rows = computed(() =>
    threadRows(this.line(), this.history(), this.texts.language())
  )
  private readonly parts = computed(() => foldPath(this.rows(), FOLD))
  protected readonly folded = computed(() => this.parts().folded)
  protected readonly shownRows = computed(() => {
    const { first, last } = this.parts()
    const isFolded = this.folded().length > 0 && !this.whole()
    return (isFolded ? [...first, ...last] : this.rows()).map((row) => ({
      ...row,
      afterFold: isFolded && row === last[0],
    }))
  })
  protected readonly people = viewChildren(RtThreadRowComponent)
  /** The row at the top of the view. */
  protected readonly position = signal(0)
  protected readonly reached = computed(() => ({
    generation: this.numbered(this.shownRows()[this.position()]?.generation ?? 0),
    count: this.numbered(this.line().generations),
  }))
  protected readonly cutoff = computed(() =>
    yearText({ year: this.legendCutoffYear(), isEstimate: false }, this.texts.language())
  )

  protected numbered(value: number): string {
    return numberText(value, this.texts.language())
  }

  /** "500–550 · leyenda · tu chozno": the years, how far to trust them, what they are to you. */
  protected detailOf(row: ThreadRow): string {
    return [
      ...(row.years ? [this.texts.say(row.years)] : []),
      ...(row.legendary ? [this.texts.key('thread.legendary')] : []),
      row.generation === 0
        ? this.texts.key('thread.start')
        : this.texts.key('thread.kinship', { kinship: row.kinship }),
    ].join(' · ')
  }

  protected placeOf({ birthPlace }: ThreadRow): string | undefined {
    const place = writtenPlacePhrase(birthPlace, this.texts.language())
    return place === null ? undefined : this.texts.say(place)
  }

  /** Nothing for whoever exists on this device only: their row is plain. */
  protected linkTo(personId: string): string | undefined {
    return personPath(this.store.slug() ?? '', personId) ?? undefined
  }
}
