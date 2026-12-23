import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core'
import { Router, RouterLink } from '@angular/router'
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco'
import { LanguageService } from '../../core/i18n/language.service'
import { TreeStore } from '../../core/tree/tree.store'
import type { PersonSheet } from '../../core/tree/tree_view_models'
import { numberText } from '../../domain/number_text'
import { pluralKey } from '../../domain/plural_key'
import { GRANDPARENT_SLOTS } from '../../domain/tree/grandparent_slot'
import { kinshipSentence } from '../../domain/tree/kinship_phrase'
import { personYears } from '../../domain/tree/person_line'
import { fanPath, treePath } from '../../domain/address/tree_path'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtLegendMarkerComponent } from '../../shared/ui/legend-marker/legend-marker.component'
import { RtListComponent } from '../../shared/ui/list/list.component'
import { RtListRowComponent } from '../../shared/ui/list-row/list-row.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtPersonHeaderComponent } from '../../shared/ui/person-header/person-header.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { PersonFamily } from './person_family'
import { PersonPaths } from './person_paths'

/** What the tree says about one person, seen by the viewer. */
@Component({
  selector: 'app-person-view',
  imports: [
    PersonFamily,
    PersonPaths,
    RouterLink,
    RtButtonComponent,
    RtLegendMarkerComponent,
    RtListComponent,
    RtListRowComponent,
    RtNoteComponent,
    RtPersonHeaderComponent,
    RtStackComponent,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-stack gap="lg">
      <rt-person-header
        data-testid="person.header"
        [name]="
          sheet().name.trim() || ((sheet().living ? 'thread.living' : 'thread.unnamed') | transloco)
        "
        [lines]="lines()"
        [relation]="relation().key | transloco: relation().params"
        [branch]="slot()"
        [legendary]="legendary()"
      >
        @if (sheet().living) {
          <rt-note
            icon="lock"
            data-testid="person.living"
            [text]="'person.livingHidden' | transloco"
          />
        } @else if (legendary()) {
          <rt-legend-marker
            data-testid="person.reliability"
            [heading]="'person.legendTitle' | transloco"
            [text]="'person.legendText' | transloco"
          />
        } @else if (sheet().reliability === 'documented') {
          <rt-note
            icon="scroll-text"
            data-testid="person.reliability"
            [text]="sourcesKey() | transloco: { count: sources() }"
          />
        } @else {
          <rt-note
            icon="file-question-mark"
            data-testid="person.reliability"
            [text]="
              (sheet().sourceCount === null ? 'person.uncounted' : 'person.unsourced') | transloco
            "
          />
        }
      </rt-person-header>
      @if (sheet().kinship.value.kind === 'ancestor' && sheet().examplePaths.length > 0) {
        <app-person-paths
          [sheet]="sheet()"
          [selected]="selectedPath()"
          (choose)="choosePath.emit($event)"
        />
      }
      <app-person-family [sheet]="sheet()" />
      <ul rt-list>
        <li>
          <a
            rt-list-row
            icon="target"
            data-testid="person.fan"
            [routerLink]="fan()"
            [heading]="'person.seeFan' | transloco"
          ></a>
        </li>
      </ul>
      @if (store.viewer() !== sheet().id) {
        <button rt-button type="button" data-testid="person.seeAs" (click)="seeAs()">
          {{ 'person.seeAs' | transloco }}
        </button>
      }
    </rt-stack>
  `,
})
export class PersonView {
  protected readonly store = inject(TreeStore)
  private readonly router = inject(Router)
  private readonly transloco = inject(TranslocoService)
  private readonly language = inject(LanguageService).language

  readonly sheet = input.required<PersonSheet>()
  readonly selectedPath = input.required<number | null>()
  readonly choosePath = output<number | null>()

  protected readonly legendary = computed(() => this.sheet().reliability === 'legendary')
  private readonly branch = computed(() => this.sheet().pathGrandparents.at(0)?.branch ?? null)
  protected readonly slot = computed(() => {
    const branch = this.branch()
    return branch && GRANDPARENT_SLOTS[branch]
  })
  protected readonly relation = computed(() =>
    kinshipSentence(
      this.sheet().kinship,
      { branch: this.branch(), legendary: this.legendary() },
      this.language()
    )
  )
  /** The viewer's own has no id in its address. */
  protected readonly fan = computed(() => {
    const { id } = this.sheet()
    return fanPath(this.store.slug() ?? '', id === this.store.viewer() ? undefined : id)
  })
  protected readonly sources = computed(() =>
    numberText(this.sheet().sourceCount ?? 0, this.language())
  )
  protected readonly sourcesKey = computed(() =>
    pluralKey('person.documented', this.sheet().sourceCount ?? 0, this.language())
  )

  protected readonly lines = computed(() => {
    const { birth, death, year, living } = this.sheet()
    const dated = { birth: birth?.dated ?? null, death: death?.dated ?? null, year, living }
    const place = (key: string, name: string | undefined) =>
      name ? [{ key, params: { place: name } }] : []
    return [
      ...personYears(dated, this.language()),
      ...place('person.bornIn', birth?.place?.name),
      ...place('person.diedIn', death?.place?.name),
    ].map(({ key, params }) => this.transloco.translate(key, params))
  })

  protected seeAs(): void {
    if (this.store.chooseViewer(this.sheet().id)) {
      void this.router.navigateByUrl(treePath(this.store.slug() ?? ''))
    }
  }
}
