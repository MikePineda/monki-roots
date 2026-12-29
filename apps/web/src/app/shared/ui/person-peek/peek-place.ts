import { DestroyRef, ElementRef, computed, inject, type Signal } from '@angular/core'
import { RtStageFrameComponent } from '../stage-frame/stage-frame.component'

/** Over the bottom navigation, as tall as the frame of the app says that is now. */
const OVER_THE_NAVIGATION =
  'sticky bottom-[var(--frame-foot,calc(var(--nav)+env(safe-area-inset-bottom)))] z-10 -mx-4 block ' +
  'desktop:hidden'
/** Over a drawing that has the whole screen, on every size of it. */
const OVER_THE_STAGE =
  'visible fixed inset-x-0 bottom-0 z-20 mx-auto block max-w-(--column-max) bg-surface-0 rounded-t-lg ' +
  'pb-[env(safe-area-inset-bottom)]'

/** The paper of a sheet about whoever or whatever was chosen in a drawing. */
export const PEEK_PAPER =
  'flex max-h-[60dvh] flex-col gap-3 overflow-y-auto rounded-t-lg border-t-2 border-ink-1 bg-surface-0 ' +
  'px-4 pt-4 pb-3 text-ink-1'

/**
 * Where such a sheet stands (`rt-person-peek`, `rt-place-peek`): the classes of its host. It
 * tells its `rt-stage-frame` that it is there, so that the drawing keeps clear of it.
 */
export function peekPlace(): Signal<string> {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const frame = inject(RtStageFrameComponent, { optional: true })
  frame?.standing.set(host)
  inject(DestroyRef).onDestroy(() => frame?.standing.update((one) => (one === host ? null : one)))
  return computed(() => (frame?.isWhole() ? OVER_THE_STAGE : OVER_THE_NAVIGATION))
}
