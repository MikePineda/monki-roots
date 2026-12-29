import { ChangeDetectionStrategy, Component, input } from '@angular/core'
import type { IconName } from '../icon/icon-names'
import { RtIconCircleComponent } from '../icon/icon-circle.component'

/**
 * One line of an `rt-list` about a thing that leads nowhere and has one thing to do: its icon
 * in a warm circle, what it is over what there is to know of it, and at the end a text button
 * (the content). Only the button is a target. Where the words and the button do not fit side
 * by side, as with very large text, each takes a row of its own and no word is cut.
 */
@Component({
  selector: 'rt-action-row',
  imports: [RtIconCircleComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex min-h-(--row) flex-wrap items-center gap-x-3 gap-y-1 py-2 text-ink-1' },
  template: `
    <rt-icon-circle [name]="icon()" />
    <div class="min-w-0 flex-1 basis-40">
      <p class="type-body-strong wrap-break-word">{{ heading() }}</p>
      <p class="type-year wrap-break-word text-ink-2">{{ detail() }}</p>
    </div>
    <ng-content />
  `,
})
export class RtActionRowComponent {
  readonly icon = input.required<IconName>()
  readonly heading = input.required<string>()
  readonly detail = input.required<string>()
}
