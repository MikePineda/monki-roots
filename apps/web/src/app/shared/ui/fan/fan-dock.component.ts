import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core'
import { RtStageFrameComponent } from '../stage-frame/stage-frame.component'

/**
 * Keeps an `rt-fan-panel` in sight over the bottom navigation. It is apart
 * because `position: sticky` stops at the edges of the parent: put the dock
 * next to the fan, not inside a component of its own. Over a drawing that has
 * the whole screen it stands at the foot of the screen.
 */
@Component({
  selector: 'rt-fan-dock',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': 'place()' },
  template: `<ng-content />`,
})
export class RtFanDockComponent {
  private readonly stageFrame = inject(RtStageFrameComponent, { optional: true })
  protected readonly place = computed(() =>
    this.stageFrame?.isWhole()
      ? 'visible fixed inset-x-0 bottom-0 z-20 mx-auto block max-w-(--container-max) bg-surface-1 pb-[env(safe-area-inset-bottom)]'
      : 'sticky bottom-[calc(var(--nav)+env(safe-area-inset-bottom))] z-10 -mx-4 block'
  )
}
