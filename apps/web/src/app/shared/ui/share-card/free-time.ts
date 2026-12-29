/** Milliseconds between two looks at whether the device is free. */
const TICK = 100

/**
 * Calls `done` after some time in which the device was free to do other things. It counts
 * ticks: a stretch in which it was busy, starting the app or drawing, is one tick however
 * long it was, and what waited for its turn has one before the next. A plain timer would
 * end during that stretch. The answer calls it off.
 */
export function afterFreeTime(milliseconds: number, done: () => void): () => void {
  let left = Math.ceil(milliseconds / TICK)
  let next: ReturnType<typeof setTimeout>
  const wait = () => {
    next = setTimeout(() => {
      left -= 1
      if (left > 0) wait()
      else done()
    }, TICK)
  }
  wait()
  return () => clearTimeout(next)
}
