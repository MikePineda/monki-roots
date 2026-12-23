import { ChangeDetectionStrategy, Component } from '@angular/core'

/**
 * Keeps its content at the top of the screen while the rest of the page
 * scrolls under it, such as a search field over its results.
 */
@Component({
  selector: 'rt-sticky',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'sticky top-0 z-10 -mx-4 block bg-surface-0 px-4 pt-[env(safe-area-inset-top)] pb-3',
  },
  template: `<ng-content />`,
})
export class RtStickyComponent {}
