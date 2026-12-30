import { ChangeDetectionStrategy, Component, input } from '@angular/core'
import type { IconName } from '../icon/icon-names'
import { RtIconComponent } from '../icon/icon.component'

/**
 * Something the app itself has to say over any page, such as a newer version: one sentence
 * and its buttons, on the paper of what covers the page. It has no veil, so its edge is of
 * ink, as that of a peek. It is no dialog: nothing under it is inert and it never takes the
 * focus.
 *
 * It only is the paper. The frames give it its place at the foot of the window, in the flow
 * of the page (`rtFrameNews`, `rtFirstVisitNews`), and whoever shows it keeps the live
 * region around it.
 */
@Component({
  selector: 'rt-news',
  imports: [RtIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class:
      'pointer-events-auto @container block rounded-lg border-2 border-ink-1 bg-surface-0 text-ink-1 ' +
      'transition-opacity duration-(--motion-base) starting:opacity-0',
  },
  template: `
    <div class="flex flex-col gap-2 p-3 @max-words:p-[8px]">
      <div class="flex items-center gap-3 px-1">
        <rt-icon class="@max-words:hidden" [name]="icon()" />
        <p class="type-label min-w-0 wrap-break-word">{{ text() }}</p>
      </div>
      <div class="flex flex-wrap gap-2 *:flex-auto @max-words:gap-[4px]">
        <ng-content />
      </div>
    </div>
  `,
})
export class RtNewsComponent {
  readonly icon = input.required<IconName>()
  readonly text = input.required<string>()
}
