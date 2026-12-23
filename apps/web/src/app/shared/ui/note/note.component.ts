import { ChangeDetectionStrategy, Component, input } from '@angular/core'
import type { IconName } from '../icon/icon-names'
import { RtIconComponent } from '../icon/icon.component'

/** A quiet remark next to the content: an icon and a sentence. For errors use the field or an empty state. */
@Component({
  selector: 'rt-note',
  imports: [RtIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'type-label flex items-start gap-3 text-ink-2' },
  template: `
    <rt-icon [name]="icon()" />
    <span class="min-w-0 pt-0.5 wrap-anywhere">{{ text() }}</span>
  `,
})
export class RtNoteComponent {
  readonly icon = input.required<IconName>()
  readonly text = input.required<string>()
}
