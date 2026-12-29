import {
  ChangeDetectionStrategy,
  Component,
  booleanAttribute,
  computed,
  input,
} from '@angular/core'

/** `row-from-desktop` is a column on a phone, where a row would squeeze what it holds. */
export type StackDirection = 'column' | 'row' | 'row-from-desktop'
/** Where it is shown: on one of the two alone when the other says the same somewhere else. */
export type StackShown = 'always' | 'phone' | 'desktop'
export type StackGap = 'none' | 'sm' | 'md' | 'lg'

const DIRECTIONS: Record<StackDirection, string> = {
  'column': 'flex-col',
  'row': 'flex-row flex-wrap items-center',
  'row-from-desktop': 'flex-col desktop:flex-row desktop:flex-wrap desktop:items-center',
}
const GAPS: Record<StackGap, string> = { none: 'gap-0', sm: 'gap-2', md: 'gap-4', lg: 'gap-8' }

const FILL =
  'flex-1 [&>router-outlet+*]:flex [&>router-outlet+*]:min-w-0 [&>router-outlet+*]:flex-1 [&>router-outlet+*]:flex-col'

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
  /**
   * Takes the room its frame leaves: in the page of `rt-app-frame` it reaches the foot of the
   * window, and so does an `rt-split` of a stage and its panel inside it. The page that a
   * router outlet puts in it fills it as well: its own `<rt-stack fill>` then has that room.
   */
  readonly fill = input(false, { transform: booleanAttribute })

  readonly shown = input<StackShown>('always')

  protected readonly classes = computed(() =>
    [
      `flex ${DIRECTIONS[this.direction()]} ${GAPS[this.gap()]}`,
      ...(this.fill() ? [FILL] : []),
      ...(this.shown() === 'phone' ? ['desktop:hidden'] : []),
      ...(this.shown() === 'desktop' ? ['max-desktop:hidden'] : []),
    ].join(' ')
  )
}
