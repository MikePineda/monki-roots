import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { lastValue } from '../../core/last_value'
import { TreeStore } from '../../core/tree/tree.store'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { ancestorNames } from './ancestor_names'

/**
 * For a viewer the tree does not have: it holds the family of whom they descend from, one
 * person or a couple, and nothing of the rest of theirs. A line of text where the numbers
 * and the empty part of a fan would otherwise look like something is missing: nothing is,
 * and nobody is asked to fill it. A child of two persons of the tree has both of their
 * sides here and reads no note, and neither does anybody of the tree.
 */
@Component({
  selector: 'app-one-side-note',
  imports: [RtTextDirective, TranslocoPipe],
  providers: [PhraseTexts],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (names(); as names) {
      <p rtText="label" data-testid="viewer.oneSide">
        {{ 'viewer.oneSide' | transloco: { names } }}
      </p>
    }
  `,
})
export class OneSideNote {
  private readonly store = inject(TreeStore)
  private readonly texts = inject(PhraseTexts)
  private readonly viewer = lastValue(this.store.viewerNames())

  /** Whose family the tree holds, as the worker hung the viewer from it; `null` when nothing is left out. */
  protected readonly names = computed(() => {
    const ancestors = this.viewer()?.ancestors ?? []
    const descends = this.store.descendantViewer()
    if (descends === null) return null
    const hasBothParents = descends.line.length === 1 && ancestors.length === 2
    return hasBothParents ? null : ancestorNames(ancestors, this.texts)
  })
}
