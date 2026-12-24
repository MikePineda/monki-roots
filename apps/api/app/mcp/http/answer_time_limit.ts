/** How long `/mcp` may take. A call takes less than a second, and waits for a few others at most. */
export class AnswerTimeLimit {
  readonly ms: number

  constructor(ms = 30_000) {
    this.ms = ms
  }

  /**
   * The whole answer, read to its end, or `null` when it is not there in time. Then
   * `giveUp` is told: whatever still works on it answers to nobody.
   */
  async whole(work: Promise<Response>, giveUp: () => void): Promise<Response | null> {
    let timer: NodeJS.Timeout | undefined
    const late = new Promise<null>((resolve) => {
      timer = setTimeout(() => resolve(null), this.ms)
    })
    const whole = work.then(async (response) => {
      const body = await response.text()
      return new Response(body === '' ? null : body, response)
    })
    // Nobody listens any more to one that fails after the limit.
    whole.catch(() => {})
    try {
      const answer = await Promise.race([whole, late])
      if (answer === null) giveUp()
      return answer
    } finally {
      clearTimeout(timer)
    }
  }
}
