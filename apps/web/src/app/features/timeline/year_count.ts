import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  viewChild,
} from '@angular/core'
import type { GrandparentBranch } from '@monkiroots/shared'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import type { AlivePage } from '../../core/tree/tree_view_models'
import { numberText } from '../../domain/number_text'
import { pluralKey } from '../../domain/plural_key'
import { GRANDPARENT_SLOTS } from '../../domain/tree/grandparent_slot'
import { yearText } from '../../domain/year_text'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtStatGroupComponent } from '../../shared/ui/stat-tile/stat-group.component'
import { RtStatTileComponent } from '../../shared/ui/stat-tile/stat-tile.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'

/** How many ancestors were alive in a year, and by which grandparent. */
@Component({
  selector: 'app-year-count',
  imports: [RtStackComponent, RtStatGroupComponent, RtStatTileComponent, RtTextDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-stack>
      <p #count rtText="lead" tabindex="-1" aria-live="polite" data-testid="timeline.count">
        {{ sentence() }}
      </p>
      @if (tiles().length > 0) {
        <dl rt-stat-group [even]="true">
          @for (tile of tiles(); track tile.slot) {
            <div
              rt-stat-tile
              data-testid="timeline.tile"
              [value]="tile.value"
              [label]="tile.label"
              [branch]="tile.slot"
            ></div>
          }
        </dl>
        <p rtText="label" data-testid="timeline.others">{{ others() }}</p>
      }
    </rt-stack>
  `,
})
export class YearCount {
  private readonly texts = inject(PhraseTexts)
  private readonly count = viewChild.required<ElementRef<HTMLElement>>('count')

  readonly answer = input.required<AlivePage>()
  /** The known grandparents, as this page calls them. */
  readonly grandparents = input.required<readonly GrandparentBranch[]>()
  readonly names = input.required<Record<GrandparentBranch, string>>()

  protected readonly sentence = computed(() => {
    const { year, total } = this.answer()
    const params = { year: this.year(year), count: this.number(total) }
    return total === 0
      ? this.texts.key('timeline.nobody', params)
      : this.texts.key(pluralKey('timeline.alive', total, this.texts.language()), params)
  })
  protected readonly tiles = computed(() =>
    this.grandparents().map((branch) => ({
      slot: GRANDPARENT_SLOTS[branch],
      value: this.number(this.answer().only[branch]),
      label: this.texts.key('timeline.onlyThrough', { name: this.names()[branch] }),
    }))
  )
  /** Those the tiles leave out, so that the numbers add up. */
  protected readonly others = computed(() => {
    const { several, parents } = this.answer()
    const counted = (key: string, count: number) =>
      this.texts.key(pluralKey(key, count, this.texts.language()), { count: this.number(count) })
    return [
      several === 0 ? this.texts.key('timeline.noneShared') : counted('timeline.shared', several),
      ...(parents === 0 ? [] : [counted('timeline.parents', parents)]),
    ].join(' ')
  })

  /** Brings the reader here, from a chart below. */
  focus(): void {
    this.count().nativeElement.focus()
  }

  private year(year: number): string {
    return yearText({ year, isEstimate: false }, this.texts.language())
  }

  private number(value: number): string {
    return numberText(value, this.texts.language())
  }
}
