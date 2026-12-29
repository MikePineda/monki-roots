import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { lastValue } from '../../core/last_value'
import { TreeStore } from '../../core/tree/tree.store'
import { RtTextDirective } from '../../shared/ui/text/text.directive'

/**
 * For a viewer the tree does not have: it knows the family of the ancestor they named,
 * and nothing of their other side. A line of text where the numbers and the empty half
 * of a fan would otherwise look like something is missing: nothing is, and nobody is
 * asked to fill it. Nothing is drawn for anybody else.
 */
@Component({
  selector: 'app-one-side-note',
  imports: [RtTextDirective, TranslocoPipe],
  providers: [PhraseTexts],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (name(); as name) {
      <p rtText="label" data-testid="viewer.oneSide">
        {{ 'viewer.oneSide' | transloco: { name } }}
      </p>
    }
  `,
})
export class OneSideNote {
  private readonly store = inject(TreeStore)
  private readonly texts = inject(PhraseTexts)
  private readonly names = lastValue(this.store.viewerNames())

  /** The ancestor, in the words for a name that the tree hides; `null` for a viewer of the tree. */
  protected readonly name = computed(() => {
    const ancestor = this.names()?.ancestor
    if (this.store.descendantViewer() === null || !ancestor) return null
    return ancestor.name.trim() || this.texts.key('viewer.hidden')
  })
}
