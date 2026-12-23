import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core'
import { isPlainNumber } from '../text/plain-number'

/**
 * One fact of a feed: what it is about, its number for the eye, and the
 * sentence that says it whole. The content is its small table, if it has one,
 * and the link to the page that explains it; an action (`rtFactAction`) goes
 * beside the heading.
 */
@Component({
  selector: 'rt-fact-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-col gap-2 border-t border-ink-1 pt-3' },
  template: `
    <!-- The action goes under the heading where letters are so large that both do not fit. -->
    <div class="flex flex-wrap items-center justify-between gap-x-3">
      <div
        class="type-label min-w-0 flex-1 basis-40 wrap-anywhere text-ink-2"
        role="heading"
        [attr.aria-level]="level()"
      >
        {{ heading() }}
      </div>
      <!-- As tall as a finger needs, without pushing the number away from its heading. -->
      <div class="-my-3 shrink-0 empty:hidden"><ng-content select="[rtFactAction]" /></div>
    </div>
    @if (figure()) {
      <!-- The sentence has it too: read aloud, it would be heard twice. -->
      <p [class]="figureClasses()" aria-hidden="true" data-figure>
        {{ figure() }}
      </p>
    }
    <p class="type-lead wrap-anywhere text-ink-1">{{ sentence() }}</p>
    <ng-content />
  `,
})
export class RtFactCardComponent {
  readonly heading = input.required<string>()
  readonly sentence = input.required<string>()
  /** Has to be in the sentence as well. */
  readonly figure = input<string | null>()
  /** Heading level, so it fits the outline of its page. */
  readonly level = input(2)

  protected readonly figureClasses = computed(
    () =>
      'type-number lining-nums wrap-anywhere' +
      (isPlainNumber(this.figure() ?? '') ? ' tabular-nums' : '')
  )
}
