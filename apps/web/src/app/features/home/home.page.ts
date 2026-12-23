import { ChangeDetectionStrategy, Component, inject, resource } from '@angular/core'
import { RouterLink } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import { HealthClient } from '../../core/health/health.client'
import { OpenedTrees } from '../../core/opened_trees/opened_trees'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtEmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component'
import { RtIconComponent } from '../../shared/ui/icon/icon.component'
import { RtListComponent } from '../../shared/ui/list/list.component'
import { RtListRowComponent } from '../../shared/ui/list-row/list-row.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'

/**
 * The trees opened on this device, and which server build this app is talking
 * to. The server is never asked which trees there are.
 */
@Component({
  selector: 'app-home',
  imports: [
    RouterLink,
    RtButtonComponent,
    RtEmptyStateComponent,
    RtIconComponent,
    RtListComponent,
    RtListRowComponent,
    RtStackComponent,
    RtTextDirective,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-stack gap="lg">
      <p rtText="lead">{{ 'app.tagline' | transloco }}</p>
      @if (trees().length > 0) {
        <rt-stack gap="sm">
          <p rtText="label">{{ 'home.trees' | transloco }}</p>
          <ul rt-list data-testid="home.trees">
            @for (tree of trees(); track tree.slug) {
              <li>
                <a rt-list-row [routerLink]="['/t', tree.slug]" [heading]="tree.name"></a>
              </li>
            }
          </ul>
        </rt-stack>
      } @else {
        <rt-empty-state
          data-testid="home.empty"
          [level]="3"
          [heading]="'home.emptyTitle' | transloco"
          [text]="'home.emptyText' | transloco"
        />
      }
      <rt-stack gap="sm" aria-live="polite">
        <h2 rtText="title">{{ 'health.title' | transloco }}</h2>
        @if (health.isLoading()) {
          <p rtText="body" rtTextTone="secondary" data-testid="home.health.loading">
            {{ 'health.loading' | transloco }}
          </p>
        } @else if (health.hasValue()) {
          <p rtText="body" data-testid="home.health.version">
            {{ 'health.version' | transloco: { version: health.value().version } }}
          </p>
          <p rtText="body" rtTextTone="secondary" data-testid="home.health.sha">
            {{ 'health.sha' | transloco: { sha: health.value().sha } }}
          </p>
        } @else {
          <p rtText="body" data-testid="home.health.error">
            {{ 'health.error' | transloco }}
          </p>
          <rt-stack direction="row">
            <button
              rt-button
              type="button"
              data-testid="home.health.retry"
              (click)="health.reload()"
            >
              <rt-icon name="refresh-cw" />
              {{ 'health.retry' | transloco }}
            </button>
          </rt-stack>
        }
      </rt-stack>
    </rt-stack>
  `,
})
export default class HomePage {
  private readonly client = inject(HealthClient)

  protected readonly trees = inject(OpenedTrees).list
  protected readonly health = resource({
    loader: ({ abortSignal }) => this.client.read(abortSignal),
  })
}
