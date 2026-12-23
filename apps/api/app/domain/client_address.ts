import { isIP } from 'node:net'

export interface ClientAddressSources {
  trustedProxy: 'cloudflare' | undefined
  /** The `CF-Connecting-IP` header. */
  cfConnectingIp: string | undefined
  socketAddress: string | undefined
}

/**
 * Who a request is counted for. The proxy's header is believed only when that
 * proxy is the one in front; `X-Forwarded-For` never is, because anybody can
 * send it.
 */
export function clientAddress(sources: ClientAddressSources): string {
  const { trustedProxy, cfConnectingIp, socketAddress } = sources
  const claimed = cfConnectingIp?.trim() ?? ''
  const address =
    trustedProxy === 'cloudflare' && isIP(claimed) !== 0 ? claimed : (socketAddress ?? 'unknown')
  return clientNetwork(address)
}

/** One IPv6 customer owns a whole /64, so all of it counts as one client. */
function clientNetwork(address: string): string {
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(address)
  if (mapped !== null) return mapped[1]
  if (isIP(address) !== 6) return address
  const [head, tail] = address.toLowerCase().replace(/%.*$/, '').split('::')
  const left = head === '' ? [] : head.split(':')
  const right = tail ? tail.split(':') : []
  const zeros = tail === undefined ? 0 : Math.max(0, 8 - left.length - right.length)
  const groups = [...left, ...Array<string>(zeros).fill('0'), ...right]
  return `${groups
    .slice(0, 4)
    .map((group) => group.replace(/^0+(?=.)/, ''))
    .join(':')}::/64`
}
