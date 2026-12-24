import { vi } from 'vitest'

/** jsdom is always in sight. Hides the tab or brings it back, as a browser tells it. */
export function setVisibility(state: DocumentVisibilityState): void {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(state)
  document.dispatchEvent(new Event('visibilitychange'))
}
