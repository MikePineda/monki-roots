import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core'

/** Two equal columns, or one where a column would be narrower than 8rem: very large text. */
const TWO = 'grid-cols-[repeat(auto-fit,minmax(min(100%,max(8rem,calc(50%-0.5rem))),1fr))]'

/**
 * The answers to one question, 8px apart: one under the other, or two short ones side by
 * side in equal columns while their words fit there. With a `label` it is a group named by its question.
 */
@Component({
  selector: 'rt-option-group',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class]': 'classes()',
    '[attr.role]': "label() ? 'group' : null",
    '[attr.aria-label]': 'label() ?? null',
  },
  template: `<ng-content />`,
})
export class RtOptionGroupComponent {
  /** The question, where no heading right above the answers says it. */
  readonly label = input<string>()
  readonly columns = input<1 | 2>(1)

  protected readonly classes = computed(
    () => `grid gap-2 ${this.columns() === 2 ? TWO : 'grid-cols-1'}`
  )
}
