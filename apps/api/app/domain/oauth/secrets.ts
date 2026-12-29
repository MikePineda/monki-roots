import { createHash, createHmac, randomBytes } from 'node:crypto'

/**
 * Prefixes of the bearer-like values this server hands out: those of the
 * authorization server, and the secret of a link into a tree. They make a
 * leaked value recognisable (secret scanners, log redaction in
 * app/services/redact_secrets.ts) and keep the kinds apart: a
 * refresh token never opens /mcp, a code is never a token.
 */
export const SECRET_PREFIXES = {
  access: 'mr_at_',
  refresh: 'mr_rt_',
  code: 'mr_ac_',
  request: 'mr_rq_',
  invitation: 'mr_in_',
} as const

export type SecretKind = keyof typeof SECRET_PREFIXES

/** A new random value of `kind`: its prefix + 32 random bytes in base64url. */
export function newSecret(kind: SecretKind): string {
  return `${SECRET_PREFIXES[kind]}${randomBytes(32).toString('base64url')}`
}

/** 16 random bytes in base64url, for `successorSecret`. */
export const newSalt = () => randomBytes(16).toString('base64url')

/**
 * The value of `kind` that follows a used one: always the same for the same salt, so a
 * client that lost an answer gets that very answer again although only hashes are
 * stored. It takes `key`, a secret of this server, and `salt`, which is new for every
 * used one: neither gives the rest of the chain without the other.
 */
export function successorSecret(
  kind: SecretKind,
  used: string,
  { key, salt }: { key: string; salt: string }
): string {
  const digest = createHmac('sha256', key)
    .update(`successor ${kind} ${salt} ${used}`)
    .digest('base64url')
  return `${SECRET_PREFIXES[kind]}${digest}`
}

/** What the database stores instead of a secret: its SHA-256, hex. */
export function hashSecret(value: string): string {
  return createHash('sha256').update(value).digest('hex')
}
