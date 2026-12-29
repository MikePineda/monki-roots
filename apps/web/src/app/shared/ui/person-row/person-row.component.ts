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
import type { Face } from '../face/face'
import { RtFaceComponent } from '../face/face.component'
import { RtIconComponent } from '../icon/icon.component'
import { foundParts, type FoundRange } from './found-parts'

/**
 * A person as one line of an `rt-list`: the face first, so every name begins at the same
 * edge, the whole name, and one line under it with the years, what they are to you, or both.
 * On an `<a>` or a `<button>` the whole row is the target and a chevron says so. With an
 * `action` ("Soy yo") the row is a choice among people, and `selected` checks the one taken:
 * every row of such a list sets `selected`, to `false` when it is not the one.
 *
 * A long name wraps and the row grows: nothing is cut and the type never shrinks.
 */
@Component({
  selector: '[rt-person-row]',
  imports: [RtBranchMarkerComponent, RtFaceComponent, RtIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': 'classes()', '[attr.aria-pressed]': 'selected()' },
  template: `
    <!-- The name is next to it. -->
    <rt-face size="small" alt="" [face]="face()" />
    <span class="min-w-0 flex-1">
      <span [class]="nameClasses()">
        @for (part of parts(); track $index) {
          @if (part.found) {
            <mark class="bg-transparent text-inherit underline decoration-2 underline-offset-4">{{
              part.text
            }}</mark>
          } @else {
            <span>{{ part.text }}</span>
          }
        }
      </span>
      @if (detail() || branch()) {
        <span class="type-year flex items-baseline gap-1.5 leading-[1.375rem] text-ink-2">
          @if (branch(); as branch) {
            <rt-branch-marker [slot]="branch.slot" [label]="branch.name" />
          }
          <span class="min-w-0 wrap-anywhere">{{ detail() }}</span>
        </span>
      }
    </span>
    @if (selected()) {
      <rt-icon class="text-accent" name="check" />
    } @else if (action()) {
      <span class="type-body-strong shrink-0 text-accent">{{ action() }}</span>
    } @else if (tappable) {
      <rt-icon class="text-accent" name="chevron-right" />
    }
  `,
})
export class RtPersonRowComponent {
  readonly name = input.required<string>()
  /** Everybody has one: the portrait, the initials or the dashed ring. */
  readonly face = input.required<Face>()
  /** The years, or what they are to you, or both: "1931–c. 1974 · tu abuela". */
  readonly detail = input<string>()
  /** Their branch, where nothing else on the page says it: its marker stands before the years. */
  readonly branch = input<BranchRef>()
  /** A person past the legendary line: the name in italics. */
  readonly legendary = input(false)
  /** The letters of the name that somebody looked for: underlined, never coloured. */
  readonly found = input<readonly FoundRange[]>([])
  /** What pressing the row does, in a word or two, instead of the chevron. */
  readonly action = input<string>()
  /** Set on a `<button>` that is one of several choices. */
  readonly selected = input<boolean>()

  protected readonly tappable = /^(?:a|button)$/i.test(
    inject<ElementRef<HTMLElement>>(ElementRef).nativeElement.tagName
  )
  protected readonly parts = computed(() => foundParts(this.name(), this.found()))
  protected readonly classes = computed(
    () =>
      'flex min-h-(--row) w-full items-center gap-3 py-2 text-left text-ink-1' +
      (this.tappable ? ' ring-inside cursor-pointer transition-colors' : '') +
      // A choice is set in, so that its wash has room for the ring around a face.
      (this.selected() === undefined ? '' : ' rounded-sm px-2') +
      (this.selected()
        ? ' bg-accent-soft'
        : this.tappable
          ? ' hover:bg-surface-2 active:bg-surface-2'
          : '')
  )
  protected readonly nameClasses = computed(
    () =>
      'block wrap-anywhere ' +
      (this.legendary() ? 'type-name-legendary text-ink-2' : 'type-name-row')
  )
}
