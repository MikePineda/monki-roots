import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CpuBudget } from './cpu_budget.ts'

/** Keeps the processor busy for that many milliseconds of its time. */
function work(milliseconds: number): string {
  const start = process.cpuUsage()
  for (;;) {
    const { user, system } = process.cpuUsage(start)
    if (user + system >= milliseconds * 1000) return 'done'
  }
}

test('test_waiting_does_not_spend_the_budget', async () => {
  const budget = new CpuBudget(100)

  await budget.measureAsync('wait', () => new Promise((resolve) => setTimeout(resolve, 300)))

  budget.assertKept()
})

test('test_work_spends_the_budget_and_the_message_names_every_step', async () => {
  const budget = new CpuBudget(60)

  assert.equal(
    budget.measure('first', () => work(40)),
    'done'
  )
  budget.assertKept()
  assert.equal(await budget.measureAsync('second', async () => work(40)), 'done')

  assert.throws(
    () => budget.assertKept(),
    /^Error: used \d+ ms of CPU time, more than 60 ms \(first: \d+ ms, second: \d+ ms\)$/
  )
})

test('test_work_between_the_steps_is_not_measured', () => {
  const budget = new CpuBudget(60)

  budget.measure('step', () => work(10))
  work(100)

  budget.assertKept()
})
