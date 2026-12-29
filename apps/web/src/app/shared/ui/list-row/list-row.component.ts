import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  booleanAttribute,
  computed,
  inject,
  input,
} from '@angular/core'
import type { BranchRef } from '../branch/branch'
import { RtBranchMarkerComponent } from '../branch/branch-marker.component'
import type { IconName } from '../icon/icon-names'
import { RtIconCircleComponent } from '../icon/icon-circle.component'
import { RtIconComponent } from '../icon/icon.component'
import { RtPortraitComponent, type PortraitSource } from '../portrait/portrait.component'
import { RtStatePillComponent } from '../state-pill/state-pill.component'

/** `setting` is a lower row with a bare icon. A person with a face is an `rt-person-row`. */
export type ListRowKind = 'person' | 'destination' | 'setting'

/**
 * One line of an `rt-list`: a destination with its icon in a warm circle, or a setting. On an
 * `<a>` or a `<button>` the whole row is the target and a chevron says so; on any other
 * element it only shows a value. With an `action` the row does something instead of leading
 * somewhere, and `selected` makes it a choice: washed, underlined and checked when it is on.
 */
@Component({
  selector: '[rt-list-row]',
  imports: [
    RtBranchMarkerComponent,
    RtIconCircleComponent,
    RtIconComponent,
    RtPortraitComponent,
    RtStatePillComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': 'classes()', '[attr.aria-pressed]': 'selected()' },
  template: `
    @if (icon(); as name) {
      @if (kind() === 'setting') {
        <rt-icon [name]="name" />
      } @else {
        <rt-icon-circle [name]="name" />
      }
    }
    @if (branch(); as branch) {
      <rt-branch-marker [slot]="branch.slot" [label]="branch.name" />
    }
    <!-- With large text the pill goes under the words: beside them it would cut them. -->
    <span class="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1">
      <span class="min-w-0 flex-1 basis-28">
        <span [class]="headingClasses()">{{ heading() }}</span>
        @if (detail()) {
          <span class="type-year block wrap-anywhere text-ink-2">{{ detail() }}</span>
        }
        @if (note()) {
          <span class="type-label block font-bold wrap-anywhere text-ink-1">{{ note() }}</span>
        }
      </span>
      @if (pill(); as pill) {
        <rt-state-pill tone="count" [text]="pill" />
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
  /** How many wait behind the row, in words: "3 nuevos". */
  readonly pill = input<string>()
  readonly icon = input<IconName>()
  readonly branch = input<BranchRef>()
  /** People are set in the serif, destinations and settings in the sans. */
  readonly kind = input<ListRowKind>('destination')
  /** A person past the legendary line: the name in italics. */
  readonly legendary = input(false)
  /** What pressing the row does, in a word or two, instead of the chevron. */
  readonly action = input<string>()
  /** Set on a `<button>` that is one of several choices. */
  readonly selected = input<boolean>()

  /** On the warm wash, by itself and in no card: an offer at the foot of a page. */
  readonly wash = input(false, { transform: booleanAttribute })

  protected readonly tappable = /^(?:a|button)$/i.test(
    inject<ElementRef<HTMLElement>>(ElementRef).nativeElement.tagName
  )
  protected readonly classes = computed(
    () =>
      `flex ${this.kind() === 'setting' ? 'min-h-(--row-setting)' : 'min-h-(--row)'} w-full ` +
      'items-center gap-3 py-2 text-left text-ink-1' +
      (this.tappable ? ' ring-inside cursor-pointer transition-colors' : '') +
      (this.wash() ? ' rounded-md bg-warm-soft px-4' : '') +
      (this.selected()
        ? ' line-selected bg-accent-soft px-2'
        : this.tappable && !this.wash()
          ? ' hover:bg-surface-2 active:bg-surface-2'
          : '')
  )
  protected readonly headingClasses = computed(() => {
    const style =
      this.kind() !== 'person'
        ? 'type-body-strong'
        : this.legendary()
          ? 'type-name-legendary text-ink-2'
          : 'type-name-row'
    return `block wrap-anywhere ${style}`
  })
}
