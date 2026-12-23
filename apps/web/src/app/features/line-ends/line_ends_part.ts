import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  inject,
  input,
} from '@angular/core'
import { RouterLink } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import type { GrandparentBranch } from '@monkiroots/shared'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { lastValue } from '../../core/last_value'
import { TreeStore } from '../../core/tree/tree.store'
import type { LineEndList, LineEndView } from '../../core/tree/tree_view_models'
import { personPath } from '../../domain/address/tree_path'
import { countryName } from '../../domain/fan/country_name'
import { numberText } from '../../domain/number_text'
import { GRANDPARENT_SLOTS } from '../../domain/tree/grandparent_slot'
import { yearText } from '../../domain/year_text'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import type { BranchRef } from '../../shared/ui/branch/branch'
import { RtListComponent } from '../../shared/ui/list/list.component'
import { RtListRowComponent } from '../../shared/ui/list-row/list-row.component'
import { RtLoadingStateComponent } from '../../shared/ui/loading-state/loading-state.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'

/** One page of a list of line ends, which it asks the worker for. */
@Component({
  selector: 'app-line-ends-part',
  imports: [
    RouterLink,
    RtButtonComponent,
    RtListComponent,
    RtListRowComponent,
    RtLoadingStateComponent,
    RtNoteComponent,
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
      <ul rt-list [continues]="page() > 0" [attr.aria-label]="label()">
        @for (row of rows; track row.id) {
          <li>
            <a
              rt-list-row
              kind="person"
              [attr.data-testid]="'lineEnds.' + list()"
              [routerLink]="row.link"
              [heading]="row.name"
              [detail]="row.detail"
              [note]="row.note"
              [branch]="row.branch"
              [legendary]="row.legendary"
            ></a>
          </li>
        }
      </ul>
    } @else {
      <rt-loading-state [label]="'lineEnds.loading' | transloco" />
    }
  `,
})
export class LineEndsPart {
  protected readonly store = inject(TreeStore)
  private readonly texts = inject(PhraseTexts)

  readonly list = input.required<LineEndList>()
  readonly branch = input.required<GrandparentBranch | null>()
  /** From 0. */
  readonly page = input.required<number>()
  readonly label = input.required<string>()
  /** How each grandparent is called on this page. */
  readonly names = input.required<Record<GrandparentBranch, string>>()
  /** Just asked for: the reader goes on from its first person. */
  readonly takesFocus = input(false)

  protected readonly answer = this.store.lineEndsPage(() => ({
    list: this.list(),
    branch: this.branch(),
    page: this.page(),
  }))
  private readonly shown = lastValue(this.answer)

  protected readonly rows = computed(() => this.shown()?.rows.map((row) => this.row(row)))

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
    let isDone = false
    afterRenderEffect(() => {
      if (isDone || !this.takesFocus() || this.rows() === undefined) return
      isDone = true
      host.querySelector('a')?.focus()
    })
  }

  private row(row: LineEndView) {
    const { texts } = this
    const language = texts.language()
    const { id, living, year, country, branch, missing, trust, kinship } = row
    const where = country && countryName(country.countryCode, language)
    return {
      id,
      name: row.name.trim() || texts.key(living ? 'thread.living' : 'thread.unnamed'),
      detail: [
        texts.key('thread.step', {
          generation: numberText(row.generation, language),
          kinship: kinship[language],
        }),
        year ? yearText(year, language) : texts.key('thread.undated'),
        where === null
          ? texts.key('lineEnds.noCountry')
          : country?.approximate
            ? texts.key('fan.aboutCountry', { country: where })
            : where,
        texts.key(living ? 'lineEnds.alive' : `lineEnds.trust.${trust}`),
      ].join(' · '),
      note: missing ? texts.key(`lineEnds.missing.${missing}`) : undefined,
      branch: branch
        ? ({ slot: GRANDPARENT_SLOTS[branch], name: this.names()[branch] } satisfies BranchRef)
        : undefined,
      legendary: trust === 'legendary' && !living,
      link: personPath(this.store.slug() ?? '', id),
    }
  }
}
