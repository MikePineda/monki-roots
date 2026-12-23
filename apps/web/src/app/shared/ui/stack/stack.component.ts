import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core'

export type StackDirection = 'column' | 'row'
export type StackGap = 'sm' | 'md' | 'lg'

const DIRECTIONS: Record<StackDirection, string> = {
  column: 'flex-col',
  row: 'flex-row flex-wrap items-center',
}
const GAPS: Record<StackGap, string> = { sm: 'gap-2', md: 'gap-4', lg: 'gap-8' }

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

  protected readonly classes = computed(
    () => `flex ${DIRECTIONS[this.direction()]} ${GAPS[this.gap()]}`
  )
}
