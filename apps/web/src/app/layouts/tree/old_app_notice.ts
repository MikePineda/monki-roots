import { ChangeDetectionStrategy, Component, inject } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { AppUpdater } from '../../core/app_update/app_updater'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'

/** Over every page of a saved tree whose newer version this copy of the app cannot read. */
@Component({
  selector: 'app-old-app-notice',
  imports: [RtButtonComponent, RtNoteComponent, RtStackComponent, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-stack gap="sm" data-testid="tree.oldAppNotice">
      <rt-note icon="hourglass" [text]="'tree.oldAppSaved' | transloco" />
      <rt-stack direction="row">
        <button rt-button type="button" (click)="updater.reload()">
          {{ 'tree.reload' | transloco }}
        </button>
      </rt-stack>
    </rt-stack>
  `,
})
export class OldAppNotice {
  protected readonly updater = inject(AppUpdater)
}
