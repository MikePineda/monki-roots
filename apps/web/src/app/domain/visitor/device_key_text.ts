/** How many random bytes make the key of a device: as many as a secret of the server. */
export const DEVICE_KEY_BYTES = 32

/** What the server takes in its header: 22 to 128 letters, digits, `-` and `_`. */
const DEVICE_KEY = /^[A-Za-z0-9_-]{22,128}$/

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'

/**
 * Bytes as the text that goes in a header: base64 with `-` and `_`, without padding.
 * The bytes are random and come from whoever calls: nothing here makes them.
 */
export function deviceKeyText(bytes: Uint8Array): string {
  let text = ''
  for (let at = 0; at < bytes.length; at += 3) {
    const [a, b, c] = [bytes[at], bytes[at + 1], bytes[at + 2]]
    text += ALPHABET[a >> 2] + ALPHABET[((a & 3) << 4) | ((b ?? 0) >> 4)]
    if (b !== undefined) text += ALPHABET[((b & 15) << 2) | ((c ?? 0) >> 6)]
    if (c !== undefined) text += ALPHABET[c & 63]
  }
  return text
}

/** Whether a text read from the storage is a key the server would take. Takes anything. */
export function isDeviceKey(value: unknown): value is string {
  return typeof value === 'string' && DEVICE_KEY.test(value)
}
