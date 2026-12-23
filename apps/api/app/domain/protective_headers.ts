/**
 * What the browser may do with an answer of this server: only its own files,
 * and in no frame. No domain belongs here, `'self'` is the only origin.
 * Inline styles stay allowed: Angular writes the ones of its components.
 * `blob:` lets a page preview an image that it has just drawn.
 */
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'none'",
  "form-action 'self'",
].join('; ')

/** On every answer, whatever its kind. */
export const PROTECTIVE_HEADERS = {
  'Content-Security-Policy': CONTENT_SECURITY_POLICY,
  'X-Content-Type-Options': 'nosniff',
  // The address of a page says which tree and which person it is.
  'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Opener-Policy': 'same-origin',
  // Or a page of a sibling subdomain, which sends the cookie, could tell by an
  // `<img>` whether somebody has a portrait.
  'Cross-Origin-Resource-Policy': 'same-origin',
} as const
