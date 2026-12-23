import { createServer } from 'node:http'
import type { IncomingMessage, RequestListener, Server } from 'node:http'
import type { Duplex } from 'node:stream'
import { refuseRequest, refuseSocket } from '#services/http_refusal'
import type { RefusalStatus } from '#services/http_refusal'

const STATUS_BY_ERROR: Record<string, RefusalStatus> = {
  HPE_HEADER_OVERFLOW: 431,
  HPE_CHUNK_EXTENSIONS_OVERFLOW: 413,
  ERR_HTTP_REQUEST_TIMEOUT: 408,
}

/**
 * Node's server, except that what Node refuses by itself is answered like any
 * other error of the API: with a JSON body and without an invitation to index.
 */
export function createNodeHttpServer(handle: RequestListener): Server {
  /** Connections in the middle of an answer: a second one would corrupt it. */
  const answering = new WeakSet<Duplex>()

  // The missing Host is refused below, because Node's own answer has no headers.
  const server = createServer({ requireHostHeader: false }, (request, response) => {
    answering.add(request.socket)
    response.once('close', () => answering.delete(request.socket))
    if (lacksHost(request)) refuseRequest(response, 400)
    else handle(request, response)
  })
  server.on('checkExpectation', (_request, response) => refuseRequest(response, 417))
  server.on('clientError', (error: NodeJS.ErrnoException, socket) => {
    if (!socket.writable || error.code === 'ECONNRESET' || answering.has(socket)) {
      socket.destroy()
      return
    }
    refuseSocket(socket, STATUS_BY_ERROR[error.code ?? ''] ?? 400)
  })
  return server
}

/** HTTP/1.1 demands it; 1.0 does not know it. */
function lacksHost({ httpVersion, headers }: IncomingMessage): boolean {
  return httpVersion === '1.1' && headers.host === undefined
}
