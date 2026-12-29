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
 * A long name wraps and the row grows: nothing is cut and the type never shrinks. With a very
 * large text the chevron goes, and a word that needs the whole row takes it under the face.
 */
@Component({
  selector: '[rt-person-row]',
  imports: [RtBranchMarkerComponent, RtFaceComponent, RtIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': 'classes()', '[attr.aria-pressed]': 'selected()' },
  template: `
    <!-- The name is next to it. -->
    @if (dense()) {
      <span class="w-9 shrink-0"><rt-face size="fill" alt="" [face]="face()" /></span>
    } @else {
      <rt-face size="small" alt="" [face]="face()" />
    }
    <span class="min-w-0 flex-1 basis-[min-content]">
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
        <span
          [class]="
            'flex items-baseline gap-1.5 text-ink-2 ' +
            (dense() ? 'type-caption' : 'type-year leading-[1.375rem]')
          "
        >
          @if (branch(); as branch) {
            <rt-branch-marker [slot]="branch.slot" [label]="branch.name" />
          }
          <span class="min-w-0 wrap-break-word">{{ detail() }}</span>
        </span>
      }
      @if (note(); as note) {
        <span class="type-label block font-bold wrap-break-word text-ink-1">{{ note }}</span>
      }
      @if (remark(); as remark) {
        <span class="type-caption block wrap-break-word text-ink-2">{{ remark }}</span>
      }
    </span>
    @if (selected()) {
      <rt-icon class="text-accent" name="check" />
    } @else if (action()) {
      <span class="type-body-strong shrink-0 text-accent">{{ action() }}</span>
    } @else if (tappable) {
      <rt-icon class="text-accent @max-words:hidden" name="chevron-right" />
    }
  `,
})
export class RtPersonRowComponent {
  readonly name = input.required<string>()
  /** Everybody has one: the portrait, the initials or the dashed ring. */
  readonly face = input.required<Face>()
  /** The years, or what they are to you, or both: "1931–c. 1974 · tu abuela". */
  readonly detail = input<string>()
  /** A third line that has to be noticed. */
  readonly note = input<string>()
  /** A quiet one more, such as what is missing about them. */
  readonly remark = input<string>()
  /** Their branch, where nothing else on the page says it: its marker stands before the years. */
  readonly branch = input<BranchRef>()
  /** A person past the legendary line: the name in italics. */
  readonly legendary = input(false)
  /** For the side panel of a desktop, where a pointer chooses: 46px tall, with a face of 36. */
  readonly dense = input(false, { transform: booleanAttribute })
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
      `@container flex w-full flex-wrap items-center gap-x-3 gap-y-1 text-left text-ink-1 ${this.dense() ? 'min-h-11.5 py-1' : 'min-h-(--row) py-2'}` +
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
      'block wrap-break-word ' +
      (this.legendary() ? 'type-name-legendary text-ink-2' : 'type-name-row')
  )
}
