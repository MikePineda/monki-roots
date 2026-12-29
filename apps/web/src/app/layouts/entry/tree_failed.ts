import { ChangeDetectionStrategy, Component, inject } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { TreeStore } from '../../core/tree/tree.store'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtEmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component'

/** The tree did not answer a question of the first visit: ask it again. */
@Component({
  selector: 'app-tree-failed',
  imports: [RtButtonComponent, RtEmptyStateComponent, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-empty-state
      data-testid="entry.failed"
      icon="circle-alert"
      [heading]="'tree.failedTitle' | transloco"
      [text]="'tree.failedText' | transloco"
    >
      <button rt-button type="button" (click)="store.restart()">
        {{ 'tree.retry' | transloco }}
      </button>
    </rt-empty-state>
  `,
})
export class TreeFailed {
  protected readonly store = inject(TreeStore)
}
