import { ChangeDetectionStrategy, Component, computed, inject, output } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { lastValue } from '../../core/last_value'
import { TreeStore } from '../../core/tree/tree.store'
import { treePath, WHO_PATH } from '../../domain/address/tree_path'
import { ancestorNames } from './ancestor_names'
import { RtViewerRowComponent } from '../../shared/ui/viewer-row/viewer-row.component'
import { namelessKey } from '../../domain/tree/nameless_key'

/** Who looks at the tree, and the way to "Who am I?". */
@Component({
  selector: 'app-viewer-choice',
  imports: [RtViewerRowComponent, TranslocoPipe],
  providers: [PhraseTexts],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (names(); as names) {
      <rt-viewer-row
        data-testid="viewer.choice"
        [label]="(ancestors() ? 'viewer.seenAsDescendant' : 'viewer.seenAs') | transloco"
        [name]="
          ancestors() ?? (names.viewer.name.trim() || (namelessKey(names.viewer) | transloco))
        "
        [action]="'viewer.change' | transloco"
        [link]="link()"
        (act)="leave.emit()"
      />
    }
  `,
})
export class ViewerChoice {
  protected readonly namelessKey = namelessKey

  private readonly store = inject(TreeStore)
  private readonly texts = inject(PhraseTexts)

  /** The link was followed. */
  readonly leave = output<void>()

  protected readonly names = lastValue(this.store.viewerNames())
  /** Whom a viewer the tree does not have descends from, as the worker hung them; `null` for anybody else. */
  protected readonly ancestors = computed(() =>
    ancestorNames(this.names()?.ancestors ?? [], this.texts)
  )
  protected readonly link = computed(() => `${treePath(this.store.slug() ?? '')}/${WHO_PATH}`)
}
