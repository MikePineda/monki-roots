import { ChangeDetectionStrategy, Component } from '@angular/core'

/** Lays out `rt-stat-tile`s side by side; a tile that does not fit goes to the next line. */
@Component({
  selector: 'dl[rt-stat-group]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-wrap items-start gap-x-3 gap-y-3' },
  template: `<ng-content />`,
})
export class RtStatGroupComponent {}
