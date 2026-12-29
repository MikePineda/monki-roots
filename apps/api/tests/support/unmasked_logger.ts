import { Writable } from 'node:stream'
import { Logger } from '@adonisjs/core/logger'

/** A logger that keeps what it is told, exactly as it is told: nothing is masked. */
export function unmaskedLogger() {
  const lines: string[] = []
  const destination = new Writable({
    write(chunk, _encoding, done) {
      lines.push(String(chunk))
      done()
    },
  })
  return { logger: new Logger({ enabled: true, level: 'trace', destination }), lines }
}
