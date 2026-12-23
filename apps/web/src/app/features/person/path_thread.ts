import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import type { GrandparentBranch } from '@monkiroots/shared'
import { LanguageService } from '../../core/i18n/language.service'
import { TreeStore } from '../../core/tree/tree.store'
import { numberText } from '../../domain/number_text'
import { pluralKey } from '../../domain/plural_key'
import { foldPath } from '../../domain/tree/folded_path'
import { GRANDPARENT_SLOTS } from '../../domain/tree/grandparent_slot'
import type { LinePersonView } from '../../domain/tree/line_person_view'
import { personLine } from '../../domain/tree/person_line'
import { personPath } from '../../domain/address/tree_path'
import { PersonDetailsPipe } from '../../layouts/people/person_details.pipe'
import { RtThreadGapComponent } from '../../shared/ui/thread/thread-gap.component'
import { RtThreadRowComponent } from '../../shared/ui/thread/thread-row.component'
import { RtThreadComponent } from '../../shared/ui/thread/thread.component'

/** One path from the viewer to a person, with its middle folded. */
@Component({
  selector: 'app-path-thread',
  imports: [
    PersonDetailsPipe,
    RtThreadComponent,
    RtThreadGapComponent,
    RtThreadRowComponent,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ol rt-thread data-testid="person.path" [compact]="true" [label]="label()">
      @for (row of rows(); track row.generation) {
        @if (row.opensFold) {
          <li
            rt-thread-gap
            data-testid="person.steps"
            [label]="
              open()
                ? ('person.hideSteps' | transloco)
                : (foldKey() | transloco: { count: foldedCount() })
            "
            [expanded]="open()"
            [branch]="slot()"
            [legendary]="row.legendary"
            (press)="open.set(!open())"
          ></li>
        }
        @if (!row.isFolded || open()) {
          <li
            rt-thread-row
            data-testid="person.step"
            [name]="
              $first
                ? ('person.you' | transloco)
                : row.name || ((row.living ? 'thread.living' : 'thread.unnamed') | transloco)
            "
            [detail]="
              $first
                ? row.name
                : $last
                  ? (row | personDetails)
                  : ('person.step' | transloco: { kinship: row.kinship })
            "
            [branch]="slot()"
            [origin]="$first"
            [stretch]="$first ? 'begins' : $last ? 'ends' : 'through'"
            [legendary]="row.legendary"
            [link]="$last ? undefined : row.link"
          ></li>
        }
      }
    </ol>
  `,
})
export class PathThread {
  private readonly store = inject(TreeStore)
  private readonly language = inject(LanguageService).language

  /** From the viewer up. */
  readonly path = input.required<readonly LinePersonView[]>()
  readonly branch = input.required<GrandparentBranch | null>()
  readonly label = input.required<string>()

  protected readonly open = signal(false)
  protected readonly slot = computed(() => {
    const branch = this.branch()
    return branch && GRANDPARENT_SLOTS[branch]
  })
  private readonly parts = computed(() => foldPath(this.path()))
  protected readonly foldKey = computed(() =>
    pluralKey('person.showSteps', this.parts().folded.length, this.language())
  )
  protected readonly foldedCount = computed(() =>
    numberText(this.parts().folded.length, this.language())
  )
  protected readonly rows = computed(() => {
    const { first, folded } = this.parts()
    const slug = this.store.slug() ?? ''
    return this.path().map((person, generation) => ({
      ...personLine(person, this.language()),
      generation,
      kinship: person.kinship[this.language()],
      link: personPath(slug, person.id),
      isFolded: generation >= first.length && generation < first.length + folded.length,
      opensFold: folded.length > 0 && generation === first.length,
    }))
  })
}
