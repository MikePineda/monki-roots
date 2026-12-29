import { effect, signal, type Signal } from '@angular/core'
import type { RtStageFrameComponent } from './stage-frame.component'

/**
 * Pixels at the foot of a drawing that has the whole screen which whoever was chosen in it
 * covers. The drawing leaves them empty. 0 in the page, where the drawing scrolls clear.
 */
export function coveredFoot(frame: RtStageFrameComponent | null): Signal<number> {
  const covered = signal(0)
  effect((onCleanup) => {
    const standing = frame?.isWhole() ? frame.standing() : null
    covered.set(standing?.offsetHeight ?? 0)
    if (!standing || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => covered.set(standing.offsetHeight))
    observer.observe(standing)
    onCleanup(() => observer.disconnect())
  })
  return covered.asReadonly()
}
