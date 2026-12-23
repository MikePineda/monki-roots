import { ChangeDetectionStrategy, Component } from '@angular/core'

/**
 * The way from an `rt-stat-tile` to the page that explains its number:
 * `<a rt-stat-link routerLink="…">See the map</a>` inside a normal
 * tile. It covers the tile, so all of it can be pressed.
 */
@Component({
  selector: 'a[rt-stat-link]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class:
      'type-label absolute inset-0 flex items-end font-semibold whitespace-nowrap text-accent underline ' +
      'underline-offset-4 hover:text-accent-hover active:text-accent-pressed',
  },
  template: `<ng-content />`,
})
export class RtStatLinkComponent {}
