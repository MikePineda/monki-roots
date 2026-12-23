import { ChangeDetectionStrategy, Component, inject, resource } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { HealthClient } from '../../core/health/health.client'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtIconComponent } from '../../shared/ui/icon/icon.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'

/** The only screen so far: which server build this app is talking to. */
@Component({
  selector: 'app-home',
  imports: [RtButtonComponent, RtIconComponent, RtStackComponent, RtTextDirective, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-stack gap="lg">
      <p rtText="lead">{{ 'app.tagline' | transloco }}</p>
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

  protected readonly health = resource({
    loader: ({ abortSignal }) => this.client.read(abortSignal),
  })
}
