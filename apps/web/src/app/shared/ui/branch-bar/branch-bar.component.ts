import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
} from '@angular/core'
import type { BranchSlot } from '../branch/branch'
import { BRANCH_FILLS } from '../branch/branch-fill'
import { RtBranchMarkerComponent } from '../branch/branch-marker.component'

/**
 * How much of something there is through one grandparent, as a row of an `rt-list`: the
 * marker, the name, a bar in the colour of the branch against the largest, and the count,
 * with one line under them. On a `<button>` it chooses that branch, and `selected` says
 * which one is chosen, with a wash, a line at the left and `aria-pressed`. The row for all of
 * them together has neither marker nor bar.
 */
@Component({
  selector: '[rt-branch-bar]',
  imports: [RtBranchMarkerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': 'classes()', '[attr.aria-pressed]': 'selected()' },
  template: `
    @if (selected()) {
      <span
        aria-hidden="true"
        class="absolute inset-y-2 left-0 w-(--selected-line) rounded-full bg-accent"
      ></span>
    }
    <span class="flex w-full min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
      <span class="flex max-w-full grow basis-28 items-center gap-2">
        @if (branch(); as slot) {
          <rt-branch-marker [slot]="slot" />
        }
        <span class="type-name-row max-w-full wrap-break-word">{{ name() }}</span>
      </span>
      @if (branch(); as slot) {
        <span class="block h-3.5 grow-2 basis-24" aria-hidden="true">
          @if (share() > 0) {
            <span
              data-bar
              [class]="'block h-full min-w-1 rounded-full ' + fills[slot]"
              [style.width.%]="share() * 100"
            ></span>
          }
        </span>
      }
      <span class="type-body-strong min-w-10 text-right tabular-nums">{{ value() }}</span>
    </span>
    @if (detail()) {
      <span class="type-caption block text-ink-2">{{ detail() }}</span>
    }
  `,
})
export class RtBranchBarComponent {
  readonly name = input.required<string>()
  /** The count, or the words that say there is none. */
  readonly value = input.required<string>()
  /** Against the largest of the list, 0 to 1. */
  readonly share = input(0)
  readonly detail = input<string>()
  readonly branch = input<BranchSlot>()
  /** Set on every `<button>` of a list where one branch is chosen. */
  readonly selected = input<boolean>()

  protected readonly fills = BRANCH_FILLS
  private readonly isButton =
    inject<ElementRef<HTMLElement>>(ElementRef).nativeElement.tagName === 'BUTTON'
  protected readonly classes = computed(
    () =>
      'relative flex min-h-(--row-setting) w-full flex-col justify-center gap-0.5 py-2 text-left text-ink-1' +
      (this.isButton ? ' ring-inside cursor-pointer rounded-sm px-3 transition-colors' : ' px-3') +
      (this.selected() ? ' bg-accent-soft' : this.isButton ? ' hover:bg-surface-2' : '')
  )
}
