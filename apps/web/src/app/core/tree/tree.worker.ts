import { TreeRequestHandler } from './tree_request_handler'

const handler = new TreeRequestHandler()

addEventListener('message', ({ data }: MessageEvent<unknown>) => {
  postMessage(handler.handle(data))
})
