import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core'
import { isPlainNumber } from '../text/plain-number'
import type { BranchSlot } from '../branch/branch'
import { RtBranchMarkerComponent } from '../branch/branch-marker.component'

/** `hero` is the single largest number of a screen. */
export type StatTileSize = 'hero' | 'normal'

/**
 * A big number and its label, without a box: `<div rt-stat-tile>` inside a
 * `<dl rt-stat-group>`. The number never breaks, so "50 a. C." stays whole. An
 * `<a rt-stat-link>` inside leads to what the number counts.
 */
@Component({
  selector: 'div[rt-stat-tile]',
  imports: [RtBranchMarkerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': 'classes()' },
  template: `
    <dt [class]="hero() ? 'type-body-strong text-ink-1' : 'type-caption text-ink-2'">
      @if (branch(); as slot) {
        <rt-branch-marker [slot]="slot" />
      }
      {{ label() }}
      <ng-content select="[rt-stat-link]" />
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
    @if (detail()) {
      <!-- Last for the eye as well, although the tile is reversed. -->
      <dd class="type-caption order-first wrap-anywhere text-ink-2">{{ detail() }}</dd>
    }
  `,
})
export class RtStatTileComponent {
  readonly value = input.required<string>()
  readonly label = input.required<string>()
  readonly size = input<StatTileSize>('normal')
  /** The grandparent the number belongs to; the label names them. */
  readonly branch = input<BranchSlot>()
  /** A second line under the label of a `normal` tile. */
  readonly detail = input<string>()

  protected readonly isPlainNumber = computed(() => isPlainNumber(this.value()))
  protected readonly hero = computed(() => this.size() === 'hero')
  // Reversed: the label comes first for a screen reader, the number for the eye.
  protected readonly classes = computed(() =>
    this.hero()
      ? 'flex w-full flex-row-reverse flex-wrap-reverse items-baseline justify-end gap-x-3 border-b border-hairline pb-2'
      : 'relative flex flex-col-reverse justify-end has-[a]:min-w-24 has-[a]:pb-6'
  )
}
