import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core'
import type { BranchSlot } from './branch'

/** Circle, square, diamond and triangle, in a 12 by 12 box. */
const MARKERS: Record<BranchSlot, { shape: string; colour: string }> = {
  1: { shape: 'M.5 6a5.5 5.5 0 1 0 11 0a5.5 5.5 0 1 0-11 0Z', colour: 'fill-branch-1' },
  2: { shape: 'M1 1H11V11H1Z', colour: 'fill-branch-2' },
  3: { shape: 'M6 0 12 6 6 12 0 6Z', colour: 'fill-branch-3' },
  4: { shape: 'M6 .5 12 11.5H0Z', colour: 'fill-branch-4' },
}

/**
 * The marker of a grandparent branch. Decorative next to the name of the
 * branch; anywhere else it needs that name as its `label`.
 */
@Component({
  selector: 'rt-branch-marker',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-flex shrink-0' },
  template: `
    <svg
      viewBox="0 0 12 12"
      [class]="'size-3 ' + marker().colour"
      [attr.role]="label() ? 'img' : null"
      [attr.aria-label]="label() ?? null"
      [attr.aria-hidden]="label() ? null : 'true'"
      focusable="false"
    >
      <path [attr.d]="marker().shape" />
    </svg>
  `,
})
export class RtBranchMarkerComponent {
  readonly slot = input.required<BranchSlot>()
  readonly label = input<string>()

  protected readonly marker = computed(() => MARKERS[this.slot()])
}
