import { ChangeDetectionStrategy, Component } from '@angular/core'

/**
 * Keeps its content at the top of the screen while the rest of the page
 * scrolls under it, such as a search field over its results. In the frame of the app it
 * stops under the top line, as tall as that is now (`--frame-top`, which covers the safe
 * area already); anywhere else at the top of the window, clear of the safe area.
 */
@Component({
  selector: 'rt-sticky',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class:
      'sticky top-(--frame-top,0px) z-10 -mx-4 block bg-surface-0 px-4 ' +
      'pt-(--frame-safe-top,env(safe-area-inset-top)) pb-3',
  },
  template: `<ng-content />`,
})
export class RtStickyComponent {}
