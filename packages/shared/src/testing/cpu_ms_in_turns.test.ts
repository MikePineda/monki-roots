import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cpuMsInTurns } from './cpu_ms_in_turns.ts'

/** Keeps the processor busy for that many milliseconds of its time. */
function spend(milliseconds: number): void {
  const start = process.cpuUsage()
  for (;;) {
    const { user, system } = process.cpuUsage(start)
    if (user + system >= milliseconds * 1000) return
  }
}

test('test_the_works_take_turns_and_every_round_is_told_the_cheapest_first', () => {
  const turns: string[] = []
  const costs = [40, 10, 80]

  const { first, second } = cpuMsInTurns(3, () => {
    const cost = costs.shift()!
    return {
      first: () => (turns.push('first'), spend(cost)),
      second: () => (turns.push('second'), spend(20)),
    }
  })

  assert.deepEqual(turns, ['first', 'second', 'first', 'second', 'first', 'second'])
  // Never less than what was spent, however busy the machine is.
  for (const [at, cost] of [10, 40, 80].entries()) assert.ok(first[at] >= cost, `${first}`)
  assert.equal(second.length, 3)
  for (const cost of second) assert.ok(cost >= 20, `${second}`)
})

test('test_what_is_prepared_for_a_round_is_not_measured', () => {
  const { nothing } = cpuMsInTurns(2, () => {
    spend(60)
    return { nothing: () => undefined }
  })

  assert.ok(nothing[0] < 60, `${nothing}`)
})
