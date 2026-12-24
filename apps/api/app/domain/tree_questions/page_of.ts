import { createHash } from 'node:crypto'
import { QuestionError } from '#domain/tree_questions/question_error'

export interface PageRequest {
  cursor?: string
  limit: number
  /** What tells this question about this snapshot from any other one. */
  question: unknown
}

export interface Page<T> {
  rows: T[]
  total: number
  /** For the next page; `null` on the last one. */
  next_cursor: string | null
}

const CURSOR = /^(\d{1,9})\.([0-9a-f]{12})$/

/** A piece of a list. A cursor only goes on with the question that gave it. */
export function pageOf<T>(all: readonly T[], { cursor, limit, question }: PageRequest): Page<T> {
  const mark = createHash('sha256').update(JSON.stringify(question)).digest('hex').slice(0, 12)
  let start = 0
  if (cursor !== undefined) {
    const [, offset, markOfCursor] = CURSOR.exec(cursor) ?? []
    if (markOfCursor !== mark) {
      throw new QuestionError(
        'That cursor belongs to another question or to an older import: ask again without it.'
      )
    }
    start = Number(offset)
  }
  const end = start + limit
  return {
    rows: all.slice(start, end),
    total: all.length,
    next_cursor: end < all.length ? `${end}.${mark}` : null,
  }
}
