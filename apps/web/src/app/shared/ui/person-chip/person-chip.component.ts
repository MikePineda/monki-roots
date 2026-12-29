import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core'
import type { BranchRef } from '../branch/branch'
import { RtBranchMarkerComponent } from '../branch/branch-marker.component'

const BASE =
  'inline-flex min-h-(--target) max-w-full cursor-pointer items-center gap-2 rounded-sm border px-3 py-1 ' +
  'text-left transition-colors hover:bg-accent-soft'

/**
 * A person mentioned in a text, a filter or a path, on an `<a>` or a
 * `<button>`. With `pressed` set it is a toggle.
 */
@Component({
  selector: 'a[rt-person-chip], button[rt-person-chip]',
  imports: [RtBranchMarkerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class]': 'classes()',
    '[attr.aria-pressed]': 'pressed()',
  },
  template: `
    @if (branch(); as branch) {
      <rt-branch-marker [slot]="branch.slot" [label]="branch.name" />
    }
    <span [class]="nameClasses()">{{ name() }}</span>
    @if (years()) {
      <span class="type-year shrink-0 text-ink-2">{{ years() }}</span>
    }
    @if (legendaryLabel()) {
      <span class="sr-only">{{ legendaryLabel() }}</span>
    }
  `,
})
export class RtPersonChipComponent {
  readonly name = input.required<string>()
  readonly years = input<string>()
  readonly branch = input<BranchRef>()
  readonly pressed = input<boolean>()
  /** Marks someone past the legendary line, and says so to a screen reader. */
  readonly legendaryLabel = input<string>()

  protected readonly classes = computed(() => {
    const edge = this.pressed()
      ? 'line-selected border-accent bg-accent-soft'
      : 'border-hairline-strong bg-surface-0'
    return `${BASE} ${edge}${this.legendaryLabel() ? ' border-dashed' : ''}`
  })
  protected readonly nameClasses = computed(
    () =>
      'min-w-0 wrap-anywhere ' +
      (this.legendaryLabel() ? 'type-name-legendary text-ink-2' : 'type-name-row text-ink-1')
  )
}
