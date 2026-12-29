import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
} from '@angular/core'
import type { BranchRef } from '../branch/branch'
import { RtBranchMarkerComponent } from '../branch/branch-marker.component'
import { RtIconComponent } from '../icon/icon.component'

/**
 * One line of a list whose order means something, such as "my eight surnames": its
 * place, a word in the serif, who it comes from on the same line when it fits, and up to
 * two quiet remarks. On an `<a>` or a `<button>` the whole row is the target. On a desktop
 * a list can have its panel beside it: `selected` says which row the panel tells of. A
 * place where the word is `missing` says so in the sans, so a gap never looks like a name.
 */
@Component({
  selector: '[rt-numbered-row]',
  imports: [RtBranchMarkerComponent, RtIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': 'classes()', '[attr.aria-pressed]': 'selected()' },
  template: `
    @if (selected()) {
      <span
        aria-hidden="true"
        class="absolute inset-y-2 left-0 w-(--selected-line) rounded-full bg-accent"
      ></span>
    }
    <span class="type-year min-w-6 shrink-0 text-right text-ink-2 tabular-nums">{{
      number()
    }}</span>
    <span class="inline-flex w-3 shrink-0">
      @if (branch(); as branch) {
        <rt-branch-marker [slot]="branch.slot" [label]="branch.name" />
      }
    </span>
    <span class="flex max-w-full flex-1 flex-wrap items-baseline gap-x-2 wrap-break-word">
      <span [class]="missing() ? 'type-body max-w-full text-ink-2' : 'type-name-row max-w-full'">{{
        heading()
      }}</span>
      @if (detail()) {
        <span class="type-year max-w-full text-ink-2">{{ detail() }}</span>
      }
      @if (remark()) {
        <span class="type-caption basis-full text-ink-2">{{ remark() }}</span>
      }
    </span>
    @if (mark()) {
      <span class="type-caption shrink-0 text-right text-ink-2">{{ mark() }}</span>
    }
    @if (tappable) {
      <rt-icon class="text-accent" name="chevron-right" />
    }
  `,
})
export class RtNumberedRowComponent {
  readonly number = input.required<string>()
  readonly heading = input.required<string>()
  /** The heading says what is not known. */
  readonly missing = input(false)
  readonly detail = input<string>()
  /** A quiet line under the detail. */
  readonly remark = input<string>()
  /** A word or two at the end, such as "repeated". */
  readonly mark = input<string>()
  readonly branch = input<BranchRef>()
  /** Set on every `<button>` of a list whose panel is beside it. */
  readonly selected = input<boolean>()
  /** A row that nothing can select, in a list where others can: its words start where theirs do. */
  readonly inset = input(false)

  protected readonly tappable = /^(?:a|button)$/i.test(
    inject<ElementRef<HTMLElement>>(ElementRef).nativeElement.tagName
  )
  protected readonly classes = computed(
    () =>
      'relative flex min-h-(--row) w-full flex-wrap items-center gap-3 py-2 text-left text-ink-1' +
      (this.tappable ? ' ring-inside cursor-pointer transition-colors' : '') +
      (this.selected() !== undefined || this.inset() ? ' rounded-sm px-3' : '') +
      (this.selected()
        ? ' bg-accent-soft'
        : this.tappable
          ? ' hover:bg-surface-2 active:bg-surface-2'
          : '')
  )
}
