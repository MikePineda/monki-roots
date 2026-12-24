/** A question that makes no sense. The model reads the message, so it says what to do instead. */
export class QuestionError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'QuestionError'
  }
}
