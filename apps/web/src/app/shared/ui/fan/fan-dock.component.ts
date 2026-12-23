import { ChangeDetectionStrategy, Component } from '@angular/core'

/**
 * Keeps an `rt-fan-panel` in sight over the bottom navigation. It is apart
 * because `position: sticky` stops at the edges of the parent: put the dock
 * next to the fan, not inside a component of its own.
 */
@Component({
  selector: 'rt-fan-dock',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'sticky bottom-[calc(var(--nav)+env(safe-area-inset-bottom))] z-10 -mx-4 block',
  },
  template: `<ng-content />`,
})
export class RtFanDockComponent {}
