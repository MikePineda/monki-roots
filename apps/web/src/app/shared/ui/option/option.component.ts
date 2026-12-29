import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core'
import type { Face } from '../face/face'
import { RtFaceComponent } from '../face/face.component'
import { RtIconCircleComponent } from '../icon/icon-circle.component'
import type { IconName } from '../icon/icon-names'
import { RtIconComponent } from '../icon/icon.component'

/** `short` is one of two brief answers side by side, such as "Sí" and "No". */
export type OptionSize = 'row' | 'short'

/**
 * An answer to a question, as a whole row that is its own card:
 * `<button rt-option type="button" heading="Es mi papá">`. The sentence is in the first
 * person, with an optional second line, and a face or an icon circle first. The chosen one
 * has three cues: the wash, an edge in the accent and a check in place of the chevron.
 */
@Component({
  selector: 'button[rt-option], a[rt-option]',
  imports: [RtFaceComponent, RtIconCircleComponent, RtIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': 'classes()', '[attr.aria-pressed]': 'selected()' },
  template: `
    @if (face(); as face) {
      <rt-face size="small" alt="" [face]="face" />
    } @else if (icon(); as name) {
      <rt-icon-circle [name]="name" />
    }
    @if (short() && selected()) {
      <rt-icon class="text-accent" name="check" />
    }
    <span [class]="short() ? 'min-w-0' : 'min-w-0 flex-1'">
      <span class="type-body-strong block wrap-anywhere">{{ heading() }}</span>
      @if (detail()) {
        <span class="type-year block leading-[1.375rem] wrap-anywhere text-ink-2">{{
          detail()
        }}</span>
      }
    </span>
    @if (!short()) {
      <rt-icon class="text-accent" [name]="selected() ? 'check' : 'chevron-right'" />
    }
  `,
})
export class RtOptionComponent {
  /** The answer, as a sentence. */
  readonly heading = input.required<string>()
  readonly detail = input<string>()
  /** The person the answer is about. */
  readonly face = input<Face>()
  readonly icon = input<IconName>()
  readonly size = input<OptionSize>('row')
  /** Set where the answer stays on screen after it is given. */
  readonly selected = input<boolean>()

  protected readonly short = computed(() => this.size() === 'short')
  protected readonly classes = computed(
    () =>
      // The edge is always there, so choosing moves nothing.
      'flex w-full cursor-pointer items-center gap-3 rounded-md border-2 text-ink-1 ' +
      'transition-colors ' +
      (this.short()
        ? 'min-h-(--control) justify-center px-3 py-1 text-center '
        : 'min-h-(--row) px-3.5 py-2 text-left ') +
      (this.selected()
        ? 'border-accent bg-accent-soft'
        : 'border-transparent bg-surface-1 hover:bg-surface-2 active:bg-surface-2')
  )
}
