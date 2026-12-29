import { linkedSignal, type Signal } from '@angular/core'

/**
 * Whoever is chosen, while the answer about somebody else is on its way: the one before
 * stays on the screen, so that a sheet does not close and open again, nor lose the focus of
 * whoever walks from one to the next. `null` as soon as nobody is chosen.
 */
export function steadyChoice<T>(
  isChosen: () => boolean,
  answered: () => T | null
): Signal<T | null> {
  return linkedSignal<{ isChosen: boolean; answer: T | null }, T | null>({
    source: () => ({ isChosen: isChosen(), answer: answered() }),
    computation: ({ isChosen, answer }, before) =>
      isChosen ? (answer ?? before?.value ?? null) : null,
  })
}
