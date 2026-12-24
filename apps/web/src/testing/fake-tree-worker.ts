import { TreeRequestHandler } from '../app/core/tree/tree_request_handler'
import type { TreeWorkerRequest } from '../app/core/tree/tree_worker_protocol'

/** A `Worker` on this thread: copies messages like a real one and answers in a later turn. */
export class FakeTreeWorker extends EventTarget {
  static readonly started: FakeTreeWorker[] = []

  readonly requests: TreeWorkerRequest[] = []
  terminated = false
  private answered = 0
  private readonly handler = new TreeRequestHandler()

  constructor() {
    super()
    FakeTreeWorker.started.push(this)
  }

  postMessage(message: TreeWorkerRequest): void {
    const request = structuredClone(message)
    this.requests.push(request)
    setTimeout(() => {
      if (this.terminated) return
      const data = structuredClone(this.handler.handle(request))
      this.answered++
      this.dispatchEvent(new MessageEvent('message', { data }))
    })
  }

  /** Whether it has answered everything it was asked. */
  get isIdle(): boolean {
    return this.terminated || this.answered === this.requests.length
  }

  terminate(): void {
    this.terminated = true
  }
}
