import { ChangeDetectionStrategy, Component, inject } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { lastValue } from '../../core/last_value'
import { TreeStore } from '../../core/tree/tree.store'
import { RtViewerRowComponent } from '../../shared/ui/viewer-row/viewer-row.component'

/** Over every page while somebody else than the root looks at the tree: who, and the way back. */
@Component({
  selector: 'app-viewer-notice',
  imports: [RtViewerRowComponent, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (names(); as names) {
      <rt-viewer-row
        data-testid="viewer.notice"
        [label]="(names.ancestor ? 'viewer.seenAsDescendant' : 'viewer.seenAs') | transloco"
        [name]="(names.ancestor ?? names.viewer).name.trim() || ('viewer.hidden' | transloco)"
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
  protected readonly store = inject(TreeStore)
  protected readonly names = lastValue(this.store.viewerNames())
}
