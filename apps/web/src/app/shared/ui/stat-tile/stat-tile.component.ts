import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core'

/** `hero` is the single largest number of a screen. */
export type StatTileSize = 'hero' | 'normal'

/**
 * A big number and its label, without a box: `<div rt-stat-tile>` inside a
 * `<dl rt-stat-group>`. The number never breaks, so "50 a. C." stays whole.
 */
@Component({
  selector: 'div[rt-stat-tile]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': 'classes()' },
  template: `
    <dt [class]="hero() ? 'type-body-strong text-ink-1' : 'type-caption text-ink-2'">
      {{ label() }}
    </dt>
    <dd
      [class]="
        'whitespace-nowrap lining-nums ' +
        (isPlainNumber() ? 'tabular-nums ' : '') +
        (hero() ? 'type-number-hero' : 'type-number')
      "
    >
      {{ value() }}
    </dd>
  `,
})
export class RtStatTileComponent {
  readonly value = input.required<string>()
  readonly label = input.required<string>()
  readonly size = input<StatTileSize>('normal')

  /** Figures of one width also space out the points of "50 a. C.", so only numbers get them. */
  protected readonly isPlainNumber = computed(() => /^[\d.,\s]+$/.test(this.value()))
  protected readonly hero = computed(() => this.size() === 'hero')
  // Reversed: the label comes first for a screen reader, the number for the eye.
  protected readonly classes = computed(() =>
    this.hero()
      ? 'flex w-full flex-row-reverse flex-wrap-reverse items-baseline justify-end gap-x-3 border-b border-hairline pb-2'
      : 'flex flex-col-reverse'
  )
}
