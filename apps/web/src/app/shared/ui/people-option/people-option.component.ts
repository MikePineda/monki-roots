import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
} from '@angular/core'
import type { Face } from '../face/face'
import { RtFaceComponent } from '../face/face.component'
import { RtIconComponent } from '../icon/icon.component'
import { foundParts, type FoundRange } from '../person-row/found-parts'

/** `row` answers with one of several; `side` is one of two, such as a side of the family. */
export type PeopleOptionSize = 'row' | 'side'

/**
 * One person or a couple as an answer, alone in its own card: their faces first, the second
 * over the edge of the first, then the name, and one line that tells them from the others.
 * `<button rt-people-option type="button" [faces]="…" heading="…">`. On a `<div>` it says who
 * was chosen and is nothing to press.
 *
 * What somebody typed is underlined in the name and never coloured. Nothing is cut: with very
 * large text the words go under the faces and the chevron goes.
 */
@Component({
  selector: '[rt-people-option]',
  imports: [RtFaceComponent, RtIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': 'classes()' },
  template: `
    <!-- The names are next to them. -->
    <span class="flex shrink-0" data-part="faces">
      @for (face of faces(); track $index) {
        <span [class]="faceClasses($index)"><rt-face size="fill" alt="" [face]="face" /></span>
      }
    </span>
    <span class="min-w-0 flex-1 basis-[min-content]">
      <span [class]="'block wrap-break-word ' + headingClasses()">
        @for (part of parts(); track $index) {
          @if (part.found) {
            <mark class="bg-transparent text-inherit underline decoration-2 underline-offset-4">{{
              part.text
            }}</mark>
          } @else {
            <span>{{ part.text }}</span>
          }
        }</span
      >&ngsp;
      @if (names(); as names) {
        <span class="type-label block wrap-break-word text-ink-1">{{ names }}</span>&ngsp;
      }
      @if (detail(); as detail) {
        <span
          [class]="
            'block wrap-break-word text-ink-2 ' +
            (large() ? 'type-caption' : 'type-year leading-[1.375rem]')
          "
          >{{ detail }}</span
        >
      }
    </span>
    @if (tappable) {
      <rt-icon class="text-accent @max-words:hidden" name="chevron-right" />
    }
  `,
})
export class RtPeopleOptionComponent {
  readonly faces = input.required<readonly Face[]>()
  readonly heading = input.required<string>()
  /** The letters of the heading that somebody typed. */
  readonly found = input<readonly FoundRange[]>([])
  /** The given names, under a heading that is a surname. */
  readonly names = input<string | null>()
  /** What tells them from the others. */
  readonly detail = input<string | null>()
  readonly size = input<PeopleOptionSize>('row')

  protected readonly tappable = /^(?:a|button)$/i.test(
    inject<ElementRef<HTMLElement>>(ElementRef).nativeElement.tagName
  )
  protected readonly large = computed(() => this.size() === 'side')
  /** A surname steps down with very large text, so that a long one stays whole. */
  protected readonly headingClasses = computed(() =>
    this.large() ? 'type-name @max-words:[--type-name:var(--type-name-row)]' : 'type-name-row'
  )
  protected readonly parts = computed(() => foundParts(this.heading(), this.found()))
  protected readonly classes = computed(
    () =>
      '@container flex w-full flex-wrap items-center gap-x-3 gap-y-1 rounded-md bg-surface-1 ' +
      `px-3.5 text-left text-ink-1 ${this.large() ? 'min-h-24 py-3' : 'min-h-(--row) py-2'}` +
      (this.tappable
        ? ' cursor-pointer transition-colors hover:bg-surface-2 active:bg-surface-2'
        : '')
  )

  protected faceClasses(at: number): string {
    const isCouple = this.faces().length > 1
    const size = this.large() ? 'w-16' : isCouple ? 'w-11' : 'w-12'
    return `${size} shrink-0 rounded-full` + (at > 0 ? ' -ml-2 ring-2 ring-surface-1' : '')
  }
}
