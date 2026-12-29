/**
 * What a device calls itself when it makes invitations: random text that the web app
 * made and keeps. At least 128 bits in base64url, so nobody guesses the key of another
 * device, and short enough for a header.
 */
const SHAPE = /^[A-Za-z0-9_-]{22,128}$/

/** Takes anything a header may hold. `null` for whatever could not be a key. */
export function readDeviceKey(value: unknown): string | null {
  return typeof value === 'string' && SHAPE.test(value) ? value : null
}
