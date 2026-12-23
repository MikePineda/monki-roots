import { ChangeDetectionStrategy, Component } from '@angular/core'

/**
 * A list with a hairline between its items: `<ul rt-list><li>…</li></ul>`.
 * The explicit role keeps it a list in Safari, which drops it without bullets.
 */
@Component({
  selector: 'ul[rt-list], ol[rt-list]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'divide-y divide-hairline', role: 'list' },
  template: `<ng-content />`,
})
export class RtListComponent {}
