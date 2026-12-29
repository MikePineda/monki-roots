import { ChangeDetectionStrategy, Component, inject, output } from '@angular/core'
import { RouterLink } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import { AppUpdater } from '../../core/app_update/app_updater'
import { TreeGate } from '../../core/tree/tree_gate'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtEmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component'
import { RtListRowComponent } from '../../shared/ui/list-row/list-row.component'
import { RtLoadingStateComponent } from '../../shared/ui/loading-state/loading-state.component'

/**
 * What stands in place of a tree that cannot be shown, whichever address asked for it, or
 * that is on its way: what happened and the one thing to do about it.
 */
@Component({
  selector: 'app-tree-trouble',
  imports: [
    RouterLink,
    RtButtonComponent,
    RtEmptyStateComponent,
    RtListRowComponent,
    RtLoadingStateComponent,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @switch (gate.screen()) {
      @case ('loading') {
        <rt-loading-state data-testid="tree.loading" [label]="'tree.loading' | transloco" />
      }
      @case ('not_found') {
        <rt-empty-state
          data-testid="tree.notFound"
          [level]="1"
          [heading]="'tree.notFoundTitle' | transloco"
          [text]="'tree.notFoundText' | transloco"
        >
          <a rt-list-row routerLink="/" icon="house" [heading]="'tree.goHome' | transloco"></a>
        </rt-empty-state>
      }
      @case ('empty') {
        <rt-empty-state
          data-testid="tree.empty"
          icon="hourglass"
          [level]="1"
          [heading]="'tree.emptyTitle' | transloco"
          [text]="'tree.emptyText' | transloco"
        >
          <button rt-button type="button" (click)="retry.emit()">
            {{ 'tree.retry' | transloco }}
          </button>
        </rt-empty-state>
      }
      @case ('offline') {
        <rt-empty-state
          data-testid="tree.offline"
          icon="circle-alert"
          [level]="1"
          [heading]="'tree.offlineTitle' | transloco"
          [text]="'tree.offlineText' | transloco"
        >
          <button rt-button type="button" (click)="retry.emit()">
            {{ 'tree.retry' | transloco }}
          </button>
        </rt-empty-state>
      }
      @case ('app_too_old') {
        @if (updater.status() === 'unavailable') {
          <rt-empty-state
            data-testid="tree.oldApp"
            icon="hourglass"
            [level]="1"
            [heading]="'tree.oldAppTitle' | transloco"
            [text]="'tree.oldAppText' | transloco"
          >
            <button rt-button type="button" (click)="updater.reload()">
              {{ 'tree.reload' | transloco }}
            </button>
          </rt-empty-state>
        } @else {
          <rt-loading-state data-testid="tree.updating" [label]="'tree.updating' | transloco" />
        }
      }
      @case ('failed') {
        <rt-empty-state
          data-testid="tree.failed"
          icon="circle-alert"
          [level]="1"
          [heading]="'tree.failedTitle' | transloco"
          [text]="'tree.failedText' | transloco"
        >
          <button rt-button type="button" (click)="retry.emit()">
            {{ 'tree.retry' | transloco }}
          </button>
        </rt-empty-state>
      }
    }
  `,
})
export class TreeTrouble {
  protected readonly gate = inject(TreeGate)
  protected readonly updater = inject(AppUpdater)

  readonly retry = output<void>()
}
