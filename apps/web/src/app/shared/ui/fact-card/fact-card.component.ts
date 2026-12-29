import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core'

/** `warm` is the fact of the day, one on a page; `plain` is one of a feed. */
export type FactTone = 'plain' | 'warm'

const TONES: Record<FactTone, string> = { plain: 'bg-surface-1', warm: 'bg-warm-soft' }

/**
 * One fact as a card: what it is about, its number for the eye, and the
 * sentence that says it whole. The content is its small table, if it has one,
 * and the link to the page that explains it; an action (`rtFactAction`) goes
 * beside the heading. The fact of the day has its number in the sentence only.
 */
@Component({
  selector: 'rt-fact-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': 'classes()' },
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
      <p [class]="figureClasses" aria-hidden="true" data-figure>
        {{ figure() }}
      </p>
    }
    <p
      class="type-lead wrap-anywhere text-ink-1"
      data-sentence
      [attr.aria-live]="changes() ? 'polite' : null"
    >
      {{ sentence() }}
    </p>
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
  readonly tone = input<FactTone>('plain')
  /** Its action puts another fact in its place: the new sentence is read aloud. */
  readonly changes = input(false)

  protected readonly classes = computed(
    () => `flex min-w-0 flex-col gap-2 rounded-md p-4 text-ink-1 ${TONES[this.tone()]}`
  )

  protected readonly figureClasses = 'type-number lining-nums wrap-anywhere'
}
