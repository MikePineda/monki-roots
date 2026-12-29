import { ChangeDetectionStrategy, Component, computed, inject, output } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { lastValue } from '../../core/last_value'
import { TreeStore } from '../../core/tree/tree.store'
import { treePath, WHO_PATH } from '../../domain/address/tree_path'
import { RtViewerRowComponent } from '../../shared/ui/viewer-row/viewer-row.component'

/** Who looks at the tree, and the way to "Who am I?". */
@Component({
  selector: 'app-viewer-choice',
  imports: [RtViewerRowComponent, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (names(); as names) {
      <rt-viewer-row
        data-testid="viewer.choice"
        [label]="(names.ancestor ? 'viewer.seenAsDescendant' : 'viewer.seenAs') | transloco"
        [name]="(names.ancestor ?? names.viewer).name.trim() || ('viewer.hidden' | transloco)"
        [action]="'viewer.change' | transloco"
        [link]="link()"
        (act)="leave.emit()"
      />
    }
  `,
})
export class ViewerChoice {
  private readonly store = inject(TreeStore)

  /** The link was followed. */
  readonly leave = output<void>()

  protected readonly names = lastValue(this.store.viewerNames())
  protected readonly link = computed(() => `${treePath(this.store.slug() ?? '')}/${WHO_PATH}`)
}
