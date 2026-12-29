import { ChangeDetectionStrategy, Component } from '@angular/core'

/**
 * The way from an `rt-stat-tile` to the page that explains its number:
 * `<a rt-stat-link routerLink="…">See the map</a>` inside a normal
 * tile. It covers the tile, so all of it can be pressed.
 *
 * Its words are part of the tile, under the label, so the tile is as wide as they are at
 * any text size and they break before they leave the page. Its own box reaches up over the
 * label, which makes it as tall as a finger needs.
 */
@Component({
  selector: 'a[rt-stat-link]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class:
      'type-label -mt-[1.5rem] block pt-[1.5rem] font-bold text-accent underline underline-offset-4 ' +
      'after:absolute after:inset-0 hover:text-accent-hover active:text-accent-pressed',
  },
  template: `<ng-content />`,
})
export class RtStatLinkComponent {}
