import type { AssistantRequest } from '@monkiroots/shared'
import type { Phrase } from '../phrase'

/**
 * Who wants to read a tree, in words that can be trusted. The server judges it by the
 * address the answer goes to. For an unknown one only that address is said, and never
 * the name it gives itself, because anybody can pick one.
 */
export function whoAsks({ trust, name, host }: AssistantRequest): Phrase & { isUnknown: boolean } {
  return {
    key: `connect.who.${trust}`,
    params: trust === 'known' ? { name } : trust === 'unknown' ? { host } : {},
    isUnknown: trust === 'unknown',
  }
}
