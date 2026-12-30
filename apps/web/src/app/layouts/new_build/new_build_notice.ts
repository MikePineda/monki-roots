import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { NewBuild } from '../../core/app_update/new_build'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtNewsComponent } from '../../shared/ui/news/news.component'

/**
 * The popup while a newer app waits for its moment, or when this one is missing parts. The
 * frame it is given to says where it stands.
 */
@Component({
  selector: 'app-new-build-notice',
  imports: [RtButtonComponent, RtNewsComponent, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div aria-live="polite">
      @if (notice(); as notice) {
        <rt-news
          data-testid="newBuild.notice"
          [icon]="notice.icon"
          [text]="notice.text | transloco"
        >
          <button
            rt-button
            type="button"
            variant="primary"
            data-testid="newBuild.take"
            (click)="build.take()"
          >
            {{ notice.action | transloco }}
          </button>
          @if (notice.canWait) {
            <button
              rt-button
              type="button"
              variant="text"
              data-testid="newBuild.notNow"
              (click)="build.putAside()"
            >
              {{ 'newBuild.notNow' | transloco }}
            </button>
          }
        </rt-news>
      }
    </div>
  `,
})
export class NewBuildNotice {
  /** Something else has the screen, such as the tour: it is told once that is over. */
  readonly held = input(false)

  protected readonly build = inject(NewBuild)
  protected readonly notice = computed(() => {
    if (this.held()) return null
    switch (this.build.offer()) {
      case 'none':
        return null
      case 'ready':
        return {
          icon: 'refresh-cw',
          text: 'newBuild.ready',
          action: 'newBuild.take',
          canWait: true,
        } as const
      case 'broken':
        return {
          icon: 'circle-alert',
          text: 'newBuild.broken',
          action: 'newBuild.reload',
          canWait: false,
        } as const
    }
  })
}
