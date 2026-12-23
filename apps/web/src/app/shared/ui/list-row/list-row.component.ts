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
import { RtPortraitComponent, type PortraitSource } from '../portrait/portrait.component'

export type ListRowKind = 'person' | 'destination'

/**
 * One line of an `rt-list`. On an `<a>` or a `<button>` the whole row is the
 * target and a chevron says so; on any other element it only shows a value.
 * With an `action` the row does something instead of leading somewhere, and
 * `selected` makes it a choice: washed, underlined and checked when it is on.
 */
@Component({
  selector: '[rt-list-row]',
  imports: [RtBranchMarkerComponent, RtIconComponent, RtPortraitComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': 'classes()', '[attr.aria-pressed]': 'selected()' },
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
      @if (note()) {
        <span class="type-label block font-semibold wrap-anywhere text-ink-1">{{ note() }}</span>
      }
    </span>
    @if (portrait(); as portrait) {
      <!-- Half of the padding of the row, so it stays as tall as the others. -->
      <rt-portrait class="-my-1" size="small" alt="" [source]="portrait" />
    }
    @if (trailing()) {
      <span class="type-year shrink-0 whitespace-nowrap text-ink-1">{{ trailing() }}</span>
    }
    @if (selected()) {
      <rt-icon class="text-accent" name="check" />
    } @else if (action()) {
      <span class="type-body-strong shrink-0 text-accent">{{ action() }}</span>
    } @else if (tappable) {
      <rt-icon class="text-accent" name="chevron-right" />
    }
  `,
})
export class RtListRowComponent {
  readonly heading = input.required<string>()
  /** The secondary line, such as years and a place. */
  readonly detail = input<string>()
  /** A third line that has to be noticed. */
  readonly note = input<string>()
  /**
   * The person of the row. It stands after the text, so names begin at the same edge and
   * chevrons end at the same one in rows with and without it.
   */
  readonly portrait = input<PortraitSource>()
  /** A value at the end of the row. */
  readonly trailing = input<string>()
  readonly icon = input<IconName>()
  readonly branch = input<BranchRef>()
  /** People are set in the serif, destinations in the sans. */
  readonly kind = input<ListRowKind>('destination')
  /** A person past the legendary line: the name in italics. */
  readonly legendary = input(false)
  /** What pressing the row does, in a word or two, instead of the chevron. */
  readonly action = input<string>()
  /** Set on a `<button>` that is one of several choices. */
  readonly selected = input<boolean>()

  protected readonly tappable = /^(?:a|button)$/i.test(
    inject<ElementRef<HTMLElement>>(ElementRef).nativeElement.tagName
  )
  protected readonly classes = computed(
    () =>
      'flex min-h-(--row) w-full items-center gap-3 py-2 text-left text-ink-1' +
      (this.tappable ? ' ring-inside cursor-pointer transition-colors' : '') +
      (this.selected()
        ? ' line-selected bg-accent-soft px-2'
        : this.tappable
          ? ' hover:bg-surface-2 active:bg-surface-2'
          : '')
  )
  protected readonly headingClasses = computed(() => {
    const style =
      this.kind() === 'destination'
        ? 'type-body-strong'
        : this.legendary()
          ? 'type-name-legendary text-ink-2'
          : 'type-name'
    return `block wrap-anywhere ${style}`
  })
}
