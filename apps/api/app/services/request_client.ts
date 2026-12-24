import type { HttpContext } from '@adonisjs/core/http'
import { clientAddress } from '#domain/client_address'
import env from '#start/env'

/** Who a request is counted for: see `clientAddress`. */
export function requestClient({ request }: HttpContext): string {
  return clientAddress({
    trustedProxy: env.get('TRUSTED_PROXY'),
    cfConnectingIp: request.header('cf-connecting-ip'),
    socketAddress: request.request.socket.remoteAddress,
  })
}
