import { createHash, randomBytes } from 'node:crypto'

/**
 * Prefixes of the bearer-like values the authorization server hands out.
 * They make a leaked value recognisable (secret scanners, log redaction in
 * app/services/redact_secrets.ts) and keep the kinds apart: a
 * refresh token never opens /mcp, a code is never a token.
 */
export const SECRET_PREFIXES = {
  access: 'mr_at_',
  refresh: 'mr_rt_',
  code: 'mr_ac_',
  request: 'mr_rq_',
} as const

export type SecretKind = keyof typeof SECRET_PREFIXES

/** A new random value of `kind`: its prefix + 32 random bytes in base64url. */
export function newSecret(kind: SecretKind): string {
  return `${SECRET_PREFIXES[kind]}${randomBytes(32).toString('base64url')}`
}

/** What the database stores instead of a secret: its SHA-256, hex. */
export function hashSecret(value: string): string {
  return createHash('sha256').update(value).digest('hex')
}
