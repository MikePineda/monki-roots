import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import type { GrandparentBranch } from '@monkiroots/shared'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import type { AlivePage } from '../../core/tree/tree_view_models'
import { numberText } from '../../domain/number_text'
import { pluralKey } from '../../domain/plural_key'
import { GRANDPARENT_SLOTS } from '../../domain/tree/grandparent_slot'
import { RtBranchBarComponent } from '../../shared/ui/branch-bar/branch-bar.component'
import { RtCardComponent } from '../../shared/ui/card/card.component'
import { RtListComponent } from '../../shared/ui/list/list.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'

/** Through which grandparent alone the reader comes from those who were alive in a year. */
@Component({
  selector: 'app-year-split',
  imports: [
    RtBranchBarComponent,
    RtCardComponent,
    RtListComponent,
    RtStackComponent,
    RtTextDirective,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-stack gap="sm">
      <rt-card padding="rows" [label]="'timeline.splitTitle' | transloco">
        <ul rt-list>
          @for (row of rows(); track row.slot) {
            <li
              rt-branch-bar
              data-testid="timeline.tile"
              [name]="row.name"
              [value]="row.value"
              [share]="row.share"
              [branch]="row.slot"
            ></li>
          }
        </ul>
      </rt-card>
      <p rtText="label" data-testid="timeline.others">{{ others() }}</p>
    </rt-stack>
  `,
})
export class YearSplit {
  private readonly texts = inject(PhraseTexts)

  readonly answer = input.required<AlivePage>()
  /** The known grandparents, as this page calls them. */
  readonly grandparents = input.required<readonly GrandparentBranch[]>()
  readonly names = input.required<Record<GrandparentBranch, string>>()

  protected readonly rows = computed(() => {
    const { only } = this.answer()
    const most = Math.max(1, ...this.grandparents().map((branch) => only[branch]))
    return this.grandparents().map((branch) => ({
      slot: GRANDPARENT_SLOTS[branch],
      value: this.number(only[branch]),
      share: only[branch] / most,
      name: this.texts.key('timeline.onlyThrough', { name: this.names()[branch] }),
    }))
  })
  /** Those the rows leave out, so that the numbers add up. */
  protected readonly others = computed(() => {
    const { several, parents } = this.answer()
    const counted = (key: string, count: number) =>
      this.texts.key(pluralKey(key, count, this.texts.language()), { count: this.number(count) })
    return [
      several === 0 ? this.texts.key('timeline.noneShared') : counted('timeline.shared', several),
      ...(parents === 0 ? [] : [counted('timeline.parents', parents)]),
    ].join(' ')
  })

  private number(value: number): string {
    return numberText(value, this.texts.language())
  }
}
