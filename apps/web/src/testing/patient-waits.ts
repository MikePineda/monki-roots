import { vi } from 'vitest'
import { WAIT_LIMIT_MS } from './time-limits'

/**
 * Vitest gives up on a `vi.waitFor` after one second and has no option for it. This setup
 * file gives every wait of the suite the shared limit; a wait can still name its own.
 */
const PATIENT = Symbol.for('monkiroots.patient-waits')
const waits = vi as typeof vi & { [PATIENT]?: true }

// The spec files of one process share `vi`, and each of them runs this file.
if (!waits[PATIENT]) {
  waits[PATIENT] = true
  const { waitFor, waitUntil } = vi
  const patient = <T extends object>(options: number | T = {} as T) =>
    typeof options === 'number' ? options : { timeout: WAIT_LIMIT_MS, ...options }
  vi.waitFor = (callback, options) => waitFor(callback, patient(options))
  vi.waitUntil = (callback, options) => waitUntil(callback, patient(options))
}
