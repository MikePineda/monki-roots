import { ChangeDetectionStrategy, Component, input } from '@angular/core'

/**
 * A list with a hairline between its items: `<ul rt-list><li>…</li></ul>`.
 * The explicit role keeps it a list in Safari, which drops it without bullets.
 */
@Component({
  selector: 'ul[rt-list], ol[rt-list]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class]': "'divide-y divide-hairline' + (continues() ? ' border-t border-hairline' : '')",
    'role': 'list',
  },
  template: `<ng-content />`,
})
export class RtListComponent {
  /** The next part of the list above it: the hairline between items goes on. */
  readonly continues = input(false)
}
