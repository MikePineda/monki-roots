/**
 * The processor time of each piece of work in milliseconds, round by round, the cheapest
 * first. The pieces take turns: a busy moment of the machine (a slower core, a shared
 * cache) then falls on all of them alike. Take the cheapest round for a cost of its own,
 * and the middle one of each to compare two pieces.
 *
 * `prepare` runs before each round and is not measured: what remembers its answers has
 * to be new there. As with `CpuBudget`, the whole process counts.
 */
export function cpuMsInTurns<K extends string>(
  rounds: number,
  prepare: () => Record<K, () => unknown>
): Record<K, number[]> {
  const times = {} as Record<K, number[]>
  for (let round = 0; round < rounds; round++) {
    for (const [name, work] of Object.entries(prepare()) as [K, () => unknown][]) {
      const start = process.cpuUsage()
      work()
      const { user, system } = process.cpuUsage(start)
      ;(times[name] ??= []).push((user + system) / 1000)
    }
  }
  for (const all of Object.values<number[]>(times)) all.sort((a, b) => a - b)
  return times
}
