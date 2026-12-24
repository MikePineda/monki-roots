import { QuestionError } from '#domain/tree_questions/question_error'

/** Both ends count; one of them may be left out. */
export interface NumberRange {
  from?: number
  to?: number
}

export function isWithin(value: number | null, { from, to }: NumberRange): boolean {
  return (
    value !== null && (from === undefined || value >= from) && (to === undefined || value <= to)
  )
}

/** `undefined` when neither end was given. Throws when nothing can be within. */
export function rangeOf(
  what: string,
  from: number | undefined,
  to: number | undefined
): NumberRange | undefined {
  if (from === undefined && to === undefined) return undefined
  if (from !== undefined && to !== undefined && from > to) {
    throw new QuestionError(`The range of ${what} ends before it starts.`)
  }
  return { from, to }
}

/** The same for years, of which there is no 0. */
export function yearRangeOf(what: string, from?: number, to?: number): NumberRange | undefined {
  if (from === 0 || to === 0) {
    throw new QuestionError(`There is no year 0 in ${what}: 1 BCE is -1.`)
  }
  return rangeOf(what, from, to)
}
