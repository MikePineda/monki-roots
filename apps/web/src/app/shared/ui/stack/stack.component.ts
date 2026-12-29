import {
  ChangeDetectionStrategy,
  Component,
  booleanAttribute,
  computed,
  input,
} from '@angular/core'

export type StackDirection = 'column' | 'row'
export type StackGap = 'none' | 'sm' | 'md' | 'lg'

const DIRECTIONS: Record<StackDirection, string> = {
  column: 'flex-col',
  row: 'flex-row flex-wrap items-center',
}
const GAPS: Record<StackGap, string> = { none: 'gap-0', sm: 'gap-2', md: 'gap-4', lg: 'gap-8' }

/** Layout primitive: spaces its children; a row wraps instead of overflowing. */
@Component({
  selector: 'rt-stack',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': 'classes()' },
  template: `<ng-content />`,
})
export class RtStackComponent {
  readonly direction = input<StackDirection>('column')
  readonly gap = input<StackGap>('md')
  /** Behind an `<rt-sheet>` that is next to it, inside the page; `rt-page` has its own. */
  readonly dimmed = input(false)
  /**
   * Takes the room its frame leaves: in the page of `rt-app-frame` it reaches the foot of the
   * window, and so does an `rt-split` of a stage and its panel inside it.
   */
  readonly fill = input(false, { transform: booleanAttribute })

  protected readonly classes = computed(() =>
    [
      `flex ${DIRECTIONS[this.direction()]} ${GAPS[this.gap()]}`,
      ...(this.dimmed() ? ['opacity-40'] : []),
      ...(this.fill() ? ['flex-1'] : []),
    ].join(' ')
  )
}
