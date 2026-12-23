/** In the order the server prefers them. The names are those of HTTP. */
export const STATIC_ENCODINGS = ['br', 'gzip'] as const
export type StaticEncoding = (typeof STATIC_ENCODINGS)[number]

/** Text. Fonts and images are compressed already. */
const TEXT_FILE = /\.(?:css|html|js|json|svg|txt|webmanifest)$/

/** Below this a compressed answer saves no packet. */
const SMALLEST_BYTES = 1024

export function isWorthCompressing(path: string, bytes: number): boolean {
  return bytes >= SMALLEST_BYTES && TEXT_FILE.test(path)
}
