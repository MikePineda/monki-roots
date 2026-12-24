import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { NewBuild } from '../../core/app_update/new_build'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'

/** One line over the page while a newer app waits for its moment, or when this one is missing parts. */
@Component({
  selector: 'app-new-build-notice',
  imports: [RtButtonComponent, RtNoteComponent, RtStackComponent, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div aria-live="polite">
      @if (notice(); as notice) {
        <rt-stack direction="row" gap="sm" data-testid="newBuild.notice">
          <rt-note [icon]="notice.icon" [text]="notice.text | transloco" />
          <button
            rt-button
            type="button"
            variant="text"
            data-testid="newBuild.take"
            (click)="build.take()"
          >
            {{ notice.action | transloco }}
          </button>
        </rt-stack>
      }
    </div>
  `,
})
export class NewBuildNotice {
  protected readonly build = inject(NewBuild)
  protected readonly notice = computed(() => {
    switch (this.build.status()) {
      case 'none':
        return null
      case 'ready':
        return { icon: 'refresh-cw', text: 'newBuild.ready', action: 'newBuild.take' } as const
      case 'broken':
        return { icon: 'circle-alert', text: 'newBuild.broken', action: 'newBuild.reload' } as const
    }
  })
}
