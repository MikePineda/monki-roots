import { QuestionError } from '#domain/tree_questions/question_error'

export type ToolErrorCode =
  | 'invalid_question'
  | 'busy'
  | 'too_large'
  | 'no_tree'
  | 'ended'
  | 'abandoned'
  | 'stuck'
  | 'internal'

/** A failure the model may read: one plain sentence, never a detail of the inside. */
export class ToolError extends Error {
  readonly code: ToolErrorCode

  constructor(code: ToolErrorCode, message: string) {
    super(message)
    this.name = 'ToolError'
    this.code = code
  }

  /** Nobody waits for this answer any more. */
  static abandoned(): ToolError {
    return new ToolError('abandoned', 'The call ended before its answer.')
  }

  static stuck(): ToolError {
    return new ToolError('stuck', 'It took too long. Try again.')
  }

  static busy(): ToolError {
    return new ToolError('busy', 'Too many calls at once. Wait for the others, then try again.')
  }
}

/** Whatever was thrown, as the model reads it. Only `internal` hides something worth a log. */
export function toToolError(error: unknown): ToolError {
  if (error instanceof ToolError) return error
  if (error instanceof QuestionError) return new ToolError('invalid_question', error.message)
  return new ToolError('internal', 'The tree could not answer this right now. Try again later.')
}
