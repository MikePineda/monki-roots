import { once } from 'node:events'
import { createRequire } from 'node:module'
import { Worker } from 'node:worker_threads'
import { pathToFileURL } from 'node:url'

/** Adds a row to `lefts` and one to `rights` per transaction, as fast as it can. */
const PROGRAM = `
  const { workerData, parentPort } = require('node:worker_threads')
  const { createRequire } = require('node:module')
  const Database = createRequire(workerData.from)('better-sqlite3')
  const database = new Database(workerData.file)
  const left = database.prepare('insert into lefts (noise) values (randomblob(2000))')
  const right = database.prepare('insert into rights (noise) values (randomblob(2000))')
  const pair = database.transaction(() => { left.run(); right.run() })
  const written = new Int32Array(workerData.written)
  while (Atomics.load(written, 1) === 0) {
    pair.immediate()
    if (Atomics.add(written, 0, 1) === 200) parentPort.postMessage('busy')
  }
  database.close()
`

/** Writes to a database from another thread until it is stopped. */
export class PairWriter {
  readonly #shared = new Int32Array(new SharedArrayBuffer(8))
  readonly #worker: Worker

  private constructor(file: string) {
    const from = pathToFileURL(createRequire(import.meta.url).resolve('better-sqlite3')).href
    this.#worker = new Worker(PROGRAM, {
      eval: true,
      workerData: { file, from, written: this.#shared.buffer },
    })
  }

  /** Resolves when the writer is well under way. */
  static async start(file: string): Promise<PairWriter> {
    const writer = new PairWriter(file)
    await once(writer.#worker, 'message')
    return writer
  }

  get written(): number {
    return Atomics.load(this.#shared, 0)
  }

  async stop(): Promise<void> {
    const ended = once(this.#worker, 'exit')
    Atomics.store(this.#shared, 1, 1)
    await ended
  }
}
