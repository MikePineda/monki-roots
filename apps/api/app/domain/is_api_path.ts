import { API_PREFIX } from '@monkiroots/shared'

/** What programs look for at the root: the web app is no answer to them. */
const MACHINE_PATHS = ['/.well-known', '/mcp']

/** True for the API prefix, for those and for everything below them, not for look-alikes (`/apiary`). */
export function isApiPath(path: string): boolean {
  return [API_PREFIX, ...MACHINE_PATHS].some(
    (prefix) => path === prefix || path.startsWith(`${prefix}/`)
  )
}
