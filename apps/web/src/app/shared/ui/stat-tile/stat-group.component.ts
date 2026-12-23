import { ChangeDetectionStrategy, Component, input } from '@angular/core'

/** Lays out `rt-stat-tile`s side by side; a tile that does not fit goes to the next line. */
@Component({
  selector: 'dl[rt-stat-group]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class]':
      "'gap-x-3 gap-y-3 ' + (even() ? 'grid grid-cols-[repeat(auto-fit,minmax(min(9rem,100%),1fr))]' : 'flex flex-wrap items-start')",
  },
  template: `<ng-content />`,
})
export class RtStatGroupComponent {
  /** Columns of one width, for tiles that are compared with each other. */
  readonly even = input(false)
}
