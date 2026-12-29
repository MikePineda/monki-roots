import { ChangeDetectionStrategy, Component, input } from '@angular/core'

/**
 * A line of descent, one person per item, going back in time:
 * `<ol rt-thread label="…"><li rt-thread-row …></li></ol>`. It never moves
 * by itself. The explicit role keeps it a list in Safari.
 *
 * It stands in a card (`padding="rows"`), a row per person with the number of the generation
 * in a circle. The `compact` one has a line with a node for each person instead, for a line
 * inside another page. The middle of both can be folded into an `<li rt-thread-gap>`.
 */
@Component({
  selector: 'ol[rt-thread]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'class': 'block', 'role': 'list', '[attr.aria-label]': 'label()' },
  template: `<ng-content />`,
})
export class RtThreadComponent {
  readonly label = input.required<string>()
  readonly compact = input(false)
}
