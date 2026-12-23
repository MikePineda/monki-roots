import { signal } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { whenFree } from './when_free'

describe('whenFree', () => {
  it('test_values_that_arrive_meanwhile_are_skipped_but_never_the_last_one', () => {
    const year = signal(1)
    const isBusy = signal(false)
    const taken = TestBed.runInInjectionContext(() => whenFree(year, isBusy))
    const after = (change: () => void) => {
      change()
      TestBed.tick()
      return taken()
    }

    expect(after(() => year.set(2))).toBe(2)
    expect(after(() => isBusy.set(true))).toBe(2)
    expect(after(() => year.set(3))).toBe(2)
    expect(after(() => year.set(4))).toBe(2)
    expect(after(() => isBusy.set(false))).toBe(4)
  })
})
