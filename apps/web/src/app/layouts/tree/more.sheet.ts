import { ChangeDetectionStrategy, Component, inject, model, signal } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { TreeGate } from '../../core/tree/tree_gate'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtSheetComponent } from '../../shared/ui/sheet/sheet.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { ViewerChoice } from '../people/viewer_choice'
import { PreferencesComponent } from '../preferences/preferences'

type Closing = 'idle' | 'closing' | 'offline' | 'failed'

/** What "Más" opens: who looks at the tree, theme, language and the way out of the tree. */
@Component({
  selector: 'app-more-sheet',
  imports: [
    PreferencesComponent,
    RtButtonComponent,
    RtNoteComponent,
    RtSheetComponent,
    RtStackComponent,
    RtTextDirective,
    TranslocoPipe,
    ViewerChoice,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-sheet
      data-testid="more"
      [heading]="'more.title' | transloco"
      [closeLabel]="'more.dismiss' | transloco"
      [(open)]="open"
    >
      <rt-stack gap="lg">
        @if (open()) {
          <app-viewer-choice (leave)="open.set(false)" />
        }
        <app-preferences scope="more" [listed]="true" />
        <rt-stack gap="sm">
          <button
            rt-button
            type="button"
            data-testid="more.close"
            [loading]="closing() === 'closing'"
            [loadingLabel]="'more.closing' | transloco"
            (click)="close()"
          >
            {{ 'more.close' | transloco }}
          </button>
          <p rtText="label">{{ 'more.closeDetail' | transloco }}</p>
          <div aria-live="polite">
            @if (closing() === 'offline') {
              <rt-note icon="circle-alert" [text]="'more.closeOffline' | transloco" />
            } @else if (closing() === 'failed') {
              <rt-note icon="circle-alert" [text]="'more.closeFailed' | transloco" />
            }
          </div>
        </rt-stack>
      </rt-stack>
    </rt-sheet>
  `,
})
export class MoreSheet {
  private readonly gate = inject(TreeGate)

  readonly open = model(false)
  protected readonly closing = signal<Closing>('idle')

  protected async close(): Promise<void> {
    this.closing.set('closing')
    const { kind } = await this.gate.close()
    this.closing.set(kind === 'locked' ? 'idle' : kind)
    if (kind === 'locked') this.open.set(false)
  }
}
