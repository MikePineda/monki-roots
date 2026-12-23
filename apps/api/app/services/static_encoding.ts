import type { HttpRequest } from '@adonisjs/core/http'
import { STATIC_ENCODINGS } from '#domain/static_compression'
import type { StaticEncoding } from '#domain/static_compression'

/**
 * The encoding to answer with, or `null` for the file as it is. Each one is
 * asked for alone: given both, the order of the request would win, and browsers
 * write gzip first.
 */
export function staticEncodingFor(request: HttpRequest): StaticEncoding | null {
  return (
    STATIC_ENCODINGS.find((encoding) => request.encoding([encoding, 'identity']) === encoding) ??
    null
  )
}
