import { linkedSignal, type Signal } from '@angular/core'

/** One page of an answer: `of` says to which question, whatever the page. */
export interface AnswerPage<Row> {
  of: string
  rows: readonly Row[]
  total: number
  page: number
}

export interface SoFar<Row> extends AnswerPage<Row> {
  hasMore: boolean
}

/**
 * Every page of an answer until now, one after another. The rows of the question before
 * stay until the next one is answered, so that the list does not blink with each letter.
 */
export function soFar<Row>(
  answered: Signal<AnswerPage<Row> | undefined>,
  perPage: number
): Signal<SoFar<Row> | undefined> {
  return linkedSignal<AnswerPage<Row> | undefined, SoFar<Row> | undefined>({
    source: answered,
    computation: (next, previous) => {
      const before = previous?.value
      if (next === undefined) return before
      const follows = before?.of === next.of && before.page === next.page - 1
      return {
        ...next,
        rows: follows ? [...before.rows, ...next.rows] : next.rows,
        hasMore: (next.page + 1) * perPage < next.total,
      }
    },
  }).asReadonly()
}
