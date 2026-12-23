import { debounced, linkedSignal, type Signal } from '@angular/core'
import { readSearchText } from '../../domain/tree/search_text'

/** Long enough to skip the letters of a fast typist, short enough to feel immediate. */
const PAUSE_MS = 120

/**
 * The text of the results while somebody types: it counts after a pause, and until
 * then the one before stays. `restored` is what the page put in the field, which counts at once.
 */
export function settledText(text: Signal<string>, restored: () => string): Signal<string> {
  const pause = debounced(text, PAUSE_MS)
  return linkedSignal<{ text: string; isSettled: boolean }, string>({
    source: () => {
      const read = readSearchText(text())
      const isPaused = pause.hasValue() && pause.value() === text()
      return { text: read, isSettled: read === '' || read === restored() || isPaused }
    },
    computation: ({ text: read, isSettled }, previous) =>
      isSettled ? read : (previous?.value ?? read),
  }).asReadonly()
}
