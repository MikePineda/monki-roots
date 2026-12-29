import { ChangeDetectionStrategy, Component, input } from '@angular/core'

/**
 * The answers to one question, 8px apart: one under the other, or two short ones side by
 * side in equal columns. With a `label` it is a group named by its question.
 */
@Component({
  selector: 'rt-option-group',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class]': "'grid gap-2 ' + (columns() === 2 ? 'grid-cols-2' : 'grid-cols-1')",
    '[attr.role]': "label() ? 'group' : null",
    '[attr.aria-label]': 'label() ?? null',
  },
  template: `<ng-content />`,
})
export class RtOptionGroupComponent {
  /** The question, where no heading right above the answers says it. */
  readonly label = input<string>()
  readonly columns = input<1 | 2>(1)
}
