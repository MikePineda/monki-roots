/**
 * A limit for the processor time of some steps, user and system together. Unlike
 * time on the clock it does not grow while other processes have the processor, so
 * the limit is about the code and not about the machine's other work.
 *
 * It counts the whole process: measure nothing while other work runs in it.
 */
export class CpuBudget {
  readonly #limitMs: number
  readonly #steps: { name: string; cpuMs: number }[] = []

  constructor(limitMs: number) {
    this.#limitMs = limitMs
  }

  measure<T>(name: string, work: () => T): T {
    const start = process.cpuUsage()
    const result = work()
    this.#record(name, start)
    return result
  }

  async measureAsync<T>(name: string, work: () => Promise<T>): Promise<T> {
    const start = process.cpuUsage()
    const result = await work()
    this.#record(name, start)
    return result
  }

  /** Throws with the time of every step when together they used more than the limit. */
  assertKept(): void {
    const total = this.#steps.reduce((sum, { cpuMs }) => sum + cpuMs, 0)
    if (total <= this.#limitMs) return
    throw new Error(
      `used ${total.toFixed(0)} ms of CPU time, more than ${this.#limitMs} ms (${this.report()})`
    )
  }

  report(): string {
    return this.#steps.map(({ name, cpuMs }) => `${name}: ${cpuMs.toFixed(0)} ms`).join(', ')
  }

  #record(name: string, start: NodeJS.CpuUsage): void {
    const { user, system } = process.cpuUsage(start)
    this.#steps.push({ name, cpuMs: (user + system) / 1000 })
  }
}
