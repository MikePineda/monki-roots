import { isWorthCompressing } from '#domain/static_compression'
import { cacheHeadersFor } from '#services/static_cache_policy'

/**
 * The headers of a file served as it is, given its path relative to the public
 * directory. `Vary` is there too when it has compressed copies, or a shared
 * cache would give these bytes to everybody.
 */
export function staticHeadersFor(relativePath: string, bytes: number): Record<string, string> {
  return {
    ...cacheHeadersFor(relativePath),
    ...(isWorthCompressing(relativePath, bytes) && { Vary: 'Accept-Encoding' }),
  }
}
