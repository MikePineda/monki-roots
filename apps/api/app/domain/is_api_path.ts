import { API_PREFIX } from '@monkiroots/shared'

/** True for the API prefix itself and everything below it, not for look-alikes (`/apiary`). */
export function isApiPath(path: string): boolean {
  return path === API_PREFIX || path.startsWith(`${API_PREFIX}/`)
}
