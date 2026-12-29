import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core'
import type { Face } from '../face/face'
import { RtFaceComponent } from '../face/face.component'
import type { IconName } from '../icon/icon-names'
import { RtIconCircleComponent } from '../icon/icon-circle.component'
import { RtStatePillComponent } from '../state-pill/state-pill.component'
import type { MessageState } from './message-state'

/**
 * A message in the list of a desktop, on a `<button>` that shows it whole beside the list:
 * who or what it is about, the first two lines of its words, when, and how it stands. The
 * chosen one is washed with a bar of the accent at its side, and says that it is the current
 * one.
 */
@Component({
  selector: 'button[rt-message-row]',
  imports: [RtFaceComponent, RtIconCircleComponent, RtStatePillComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': 'classes()', '[attr.aria-current]': 'selected() ? "true" : null' },
  template: `
    @if (face(); as face) {
      <rt-face size="small" alt="" [face]="face" />
    } @else if (icon(); as icon) {
      <rt-icon-circle [name]="icon" />
    }
    <!-- With large text the pill goes under the words, as in a list row. -->
    <span class="flex min-w-0 flex-1 flex-wrap items-start gap-x-3 gap-y-1">
      <span class="flex min-w-0 flex-1 basis-28 flex-col gap-1">
        <span class="type-name-row min-w-0 wrap-break-word"
          ><bdi>{{ heading() }}</bdi></span
        >&ngsp;
        <span
          class="type-label line-clamp-2 min-w-0 font-medium wrap-break-word text-ink-2"
          dir="auto"
          >{{ words() }}</span>&ngsp;
        <span class="type-caption text-ink-2">{{ when() }}</span>
      </span>
      @if (state(); as state) {
        <rt-state-pill [text]="state.text" [tone]="state.tone" [icon]="state.icon" />
      }
    </span>
  `,
})
export class RtMessageRowComponent {
  readonly face = input<Face | null>(null)
  readonly icon = input<IconName>()
  readonly heading = input.required<string>()
  readonly words = input.required<string>()
  readonly when = input.required<string>()
  readonly state = input<MessageState | null>(null)
  readonly selected = input(false)

  protected readonly classes = computed(
    () =>
      'ring-inside relative flex min-h-(--row) w-full cursor-pointer items-start gap-3 px-4 py-3 ' +
      'text-left text-ink-1 transition-colors ' +
      (this.selected() ? 'line-beside bg-accent-soft' : 'hover:bg-surface-2 active:bg-surface-2')
  )
}
