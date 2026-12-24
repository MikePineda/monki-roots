import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { DeviceSharing } from '../../core/sharing/device_sharing'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtListComponent } from '../../shared/ui/list/list.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtSectionComponent } from '../../shared/ui/section/section.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'

const STEPS = ['stepAdd', 'stepAllow', 'stepAsk'] as const

/** How to let a chat app ask about this tree: the address of its connector and the steps. */
@Component({
  selector: 'app-assistant-section',
  imports: [
    RtButtonComponent,
    RtListComponent,
    RtNoteComponent,
    RtSectionComponent,
    RtStackComponent,
    RtTextDirective,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-section data-testid="assistant" [level]="3" [heading]="'assistant.title' | transloco">
      <rt-stack gap="md">
        <p rtText="body">{{ 'assistant.text' | transloco }}</p>
        <rt-stack gap="sm">
          <p rtText="label">{{ 'assistant.address' | transloco }}</p>
          <p rtText="body-strong" data-testid="assistant.address">{{ address() }}</p>
          <button rt-button type="button" data-testid="assistant.copy" (click)="copy()">
            {{ (copied() ? 'assistant.copied' : 'assistant.copy') | transloco }}
          </button>
          <div aria-live="polite">
            @if (copied() === false) {
              <rt-note icon="circle-alert" [text]="'assistant.copyFailed' | transloco" />
            }
          </div>
        </rt-stack>
        <ol rt-list data-testid="assistant.steps" [attr.aria-label]="'assistant.steps' | transloco">
          @for (step of steps; track step; let at = $index) {
            <li rtText="body">{{ at + 1 }}. {{ 'assistant.' + step | transloco }}</li>
          }
        </ol>
      </rt-stack>
    </rt-section>
  `,
})
export class AssistantSection {
  private readonly device = inject(DeviceSharing)

  readonly address = input.required<string>()
  protected readonly steps = STEPS
  protected readonly copied = signal<boolean | null>(null)

  protected async copy(): Promise<void> {
    this.copied.set(await this.device.copy(this.address()))
  }
}
