import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { lastValue } from '../../core/last_value'
import { TreeStore } from '../../core/tree/tree.store'
import { ancestorNames } from '../people/ancestor_names'
import { RtViewerRowComponent } from '../../shared/ui/viewer-row/viewer-row.component'
import { namelessKey } from '../../domain/tree/nameless_key'

/** Over every page while somebody else than the root looks at the tree: who, and the way back. */
@Component({
  selector: 'app-viewer-notice',
  imports: [RtViewerRowComponent, TranslocoPipe],
  providers: [PhraseTexts],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (names(); as names) {
      <rt-viewer-row
        data-testid="viewer.notice"
        [label]="(ancestors() ? 'viewer.seenAsDescendant' : 'viewer.seenAs') | transloco"
        [name]="
          ancestors() ?? (names.viewer.name.trim() || (namelessKey(names.viewer) | transloco))
        "
        [action]="
          names.rootGivenName.trim()
            ? ('viewer.back' | transloco: { name: names.rootGivenName.trim() })
            : ('viewer.backHidden' | transloco)
        "
        (act)="store.chooseRoot()"
      />
    }
  `,
})
export class ViewerNotice {
  protected readonly namelessKey = namelessKey

  protected readonly store = inject(TreeStore)
  private readonly texts = inject(PhraseTexts)
  protected readonly names = lastValue(this.store.viewerNames())
  /** Whom a viewer the tree does not have descends from, as the worker hung them; `null` for anybody else. */
  protected readonly ancestors = computed(() =>
    ancestorNames(this.names()?.ancestors ?? [], this.texts)
  )
}
