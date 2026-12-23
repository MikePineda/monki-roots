import { TreeRequestHandler } from './tree_request_handler'
import type { TreeWorkerRequest } from './tree_worker_protocol'

const handler = new TreeRequestHandler()

addEventListener('message', ({ data }: MessageEvent<TreeWorkerRequest>) => {
  postMessage(handler.handle(data))
})
