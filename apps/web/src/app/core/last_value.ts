import { linkedSignal, type Resource, type Signal } from '@angular/core'

/** Keeps the last answer on screen while the next one is on its way. */
export function lastValue<T>(answer: Resource<T | undefined>): Signal<T | undefined> {
  return linkedSignal<T | undefined, T | undefined>({
    source: () => (answer.hasValue() ? answer.value() : undefined),
    computation: (value, previous) => value ?? previous?.value,
  })
}
