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
import type { IconName } from '../icon/icon-names'
import { RtIconComponent } from '../icon/icon.component'

export type ListRowKind = 'person' | 'destination'

/**
 * One line of an `rt-list`. On an `<a>` or a `<button>` the whole row is the
 * target and a chevron says so; on any other element it only shows a value.
 */
@Component({
  selector: '[rt-list-row]',
  imports: [RtBranchMarkerComponent, RtIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': 'classes' },
  template: `
    @if (icon(); as name) {
      <rt-icon [name]="name" />
    }
    @if (branch(); as branch) {
      <rt-branch-marker [slot]="branch.slot" [label]="branch.name" />
    }
    <span class="min-w-0 flex-1">
      <span [class]="headingClasses()">{{ heading() }}</span>
      @if (detail()) {
        <span class="type-year block wrap-anywhere text-ink-2">{{ detail() }}</span>
      }
    </span>
    @if (trailing()) {
      <span class="type-year shrink-0 whitespace-nowrap text-ink-1">{{ trailing() }}</span>
    }
    @if (tappable) {
      <rt-icon class="text-accent" name="chevron-right" />
    }
  `,
})
export class RtListRowComponent {
  readonly heading = input.required<string>()
  /** The secondary line, such as years and a place. */
  readonly detail = input<string>()
  /** A value at the end of the row. */
  readonly trailing = input<string>()
  readonly icon = input<IconName>()
  readonly branch = input<BranchRef>()
  /** People are set in the serif, destinations in the sans. */
  readonly kind = input<ListRowKind>('destination')

  protected readonly tappable = /^(?:a|button)$/i.test(
    inject<ElementRef<HTMLElement>>(ElementRef).nativeElement.tagName
  )
  protected readonly classes =
    'flex min-h-(--row) w-full items-center gap-3 py-2 text-left text-ink-1' +
    (this.tappable
      ? ' ring-inside cursor-pointer transition-colors hover:bg-surface-2 active:bg-surface-2'
      : '')
  protected readonly headingClasses = computed(
    () => `block wrap-anywhere ${this.kind() === 'person' ? 'type-name' : 'type-body-strong'}`
  )
}
