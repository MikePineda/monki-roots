/**
 * The processor time of a call in milliseconds, in the cheapest of some rounds: what
 * `cpuMsInTurns` is for work that has to be waited for.
 */
export async function cheapestCpuMs(rounds: number, call: () => Promise<unknown>): Promise<number> {
  let cheapest = Infinity
  for (let round = 0; round < rounds; round++) {
    const start = process.cpuUsage()
    await call()
    const { user, system } = process.cpuUsage(start)
    cheapest = Math.min(cheapest, (user + system) / 1000)
  }
  return cheapest
}
