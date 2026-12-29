import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core'
import { RouterLink } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import type { GrandparentBranch } from '@monkiroots/shared'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { lastValue } from '../../core/last_value'
import { focusFirstLinkWhen } from '../../core/navigation/focus_when'
import { TreeStore } from '../../core/tree/tree.store'
import type { LineEndList, LineEndView } from '../../core/tree/tree_view_models'
import { LINE_ENDS_PREVIEW } from '../../domain/line_ends/line_ends_address'
import { personPath } from '../../domain/address/person_path'
import { countryName } from '../../domain/fan/country_name'
import { numberText } from '../../domain/number_text'
import { GRANDPARENT_SLOTS } from '../../domain/tree/grandparent_slot'
import { yearText } from '../../domain/year_text'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import type { BranchRef, BranchSlot } from '../../shared/ui/branch/branch'
import { RtListComponent } from '../../shared/ui/list/list.component'
import { RtLoadingStateComponent } from '../../shared/ui/loading-state/loading-state.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtPersonRowComponent } from '../../shared/ui/person-row/person-row.component'
import { RtTablePersonComponent } from '../../shared/ui/table/table-person.component'
import { RtTableComponent } from '../../shared/ui/table/table.component'
import { isDesktopWide } from '../../shared/ui/breakpoint/desktop-width'
import { rowFace } from '../../layouts/people/row_face'
import { namePlaceholderKey } from '../../domain/tree/name_placeholder'

/** One page of a list of line ends, which it asks the worker for. */
@Component({
  selector: 'app-line-ends-part',
  imports: [
    RouterLink,
    RtButtonComponent,
    RtListComponent,
    RtLoadingStateComponent,
    RtNoteComponent,
    RtPersonRowComponent,
    RtTableComponent,
    RtTablePersonComponent,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (answer.error()) {
      <rt-note
        icon="circle-alert"
        data-testid="lineEnds.partFailed"
        [text]="'lineEnds.failed' | transloco"
      />
      <button rt-button type="button" (click)="store.restart()">
        {{ 'tree.retry' | transloco }}
      </button>
    } @else if (rows(); as rows) {
      @if (desktop()) {
        <table rt-table roomy [attr.aria-label]="label()">
          <thead>
            <tr>
              <th scope="col">{{ 'lineEnds.table.person' | transloco }}</th>
              <th scope="col">{{ 'lineEnds.table.year' | transloco }}</th>
              <th scope="col">{{ 'lineEnds.table.kinship' | transloco }}</th>
            </tr>
          </thead>
          <tbody>
            @for (row of rows; track row.id) {
              <tr>
                <th scope="row">
                  <a
                    rt-table-person
                    [attr.data-testid]="'lineEnds.' + list()"
                    [routerLink]="row.link"
                    [name]="row.name"
                    [face]="row.face"
                    [detail]="row.note"
                    [legendary]="row.legendary"
                  ></a>
                </th>
                <td>{{ row.year }}</td>
                <td>{{ row.kinship }}</td>
              </tr>
            }
          </tbody>
        </table>
      } @else {
        <ul rt-list [continues]="page() > 0" [attr.aria-label]="label()">
          @for (row of rows; track row.id) {
            <li>
              <a
                rt-person-row
                [attr.data-testid]="'lineEnds.' + list()"
                [routerLink]="row.link"
                [name]="row.name"
                [face]="row.face"
                [detail]="row.kinship + ' · ' + row.year"
                [remark]="row.note"
                [branch]="row.branch"
                [legendary]="row.legendary"
              ></a>
            </li>
          }
        </ul>
      }
    } @else {
      <rt-loading-state [label]="'lineEnds.loading' | transloco" />
    }
  `,
})
export class LineEndsPart {
  protected readonly store = inject(TreeStore)
  private readonly texts = inject(PhraseTexts)
  private readonly face = rowFace()
  protected readonly desktop = isDesktopWide()

  readonly list = input.required<LineEndList>()
  readonly branch = input.required<GrandparentBranch | null>()
  /** From 0. */
  readonly page = input.required<number>()
  readonly label = input.required<string>()
  /** How each grandparent is called on this page. */
  readonly names = input.required<Record<GrandparentBranch, string>>()
  /** Only the nearest ones, before somebody opens the list. */
  readonly preview = input(false)
  /** Just asked for: the reader goes on from this person, from 0. */
  readonly focusAt = input<number | null>(null)

  protected readonly answer = this.store.lineEndsPage(() => ({
    list: this.list(),
    branch: this.branch(),
    page: this.page(),
  }))
  private readonly shown = lastValue(this.answer)

  protected readonly rows = computed(() =>
    this.shown()
      ?.rows.slice(0, this.preview() ? LINE_ENDS_PREVIEW : undefined)
      .map((row) => this.row(row))
  )

  constructor() {
    focusFirstLinkWhen(
      () => this.focusAt() !== null && (this.rows()?.length ?? 0) > this.focusAt()!,
      () => this.focusAt() ?? 0
    )
  }

  private row(row: LineEndView) {
    const { texts } = this
    const language = texts.language()
    const { id, living, year, country, branch, missing, trust, kinship } = row
    const where = country && countryName(country.countryCode, language)
    const name = row.name.trim() || texts.key(namePlaceholderKey({ id, living }))
    return {
      ...{ id, name, face: this.face({ id, name: row.name }, slotOf(branch)) },
      kinship: texts.key('lineEnds.kinship', {
        generation: numberText(row.generation, language),
        kinship: kinship[language],
      }),
      year: year ? yearText(year, language) : texts.key('thread.undated'),
      // First what a relative could tell, then what is known to look for it with.
      note: [
        texts.key(`lineEnds.missing.${missing ?? 'both'}`),
        where === null
          ? texts.key('lineEnds.noCountry')
          : country?.approximate
            ? texts.key('fan.aboutCountry', { country: where })
            : where,
        texts.key(living ? 'lineEnds.alive' : `lineEnds.trust.${trust}`),
      ].join(' · '),
      branch: branch
        ? ({ slot: GRANDPARENT_SLOTS[branch], name: this.names()[branch] } satisfies BranchRef)
        : undefined,
      legendary: trust === 'legendary' && !living,
      link: personPath(this.store.slug() ?? '', id),
    }
  }
}

function slotOf(branch: GrandparentBranch | null): BranchSlot | undefined {
  return branch === null ? undefined : GRANDPARENT_SLOTS[branch]
}
