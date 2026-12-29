import { SECRET_PREFIXES } from '#domain/oauth/secrets'

/** What `newSecret('invitation')` gives: the prefix and 32 random bytes in base64url. */
const SHAPE = new RegExp(`^${SECRET_PREFIXES.invitation}[A-Za-z0-9_-]{43}$`)

/** Takes anything a body may hold. `null` for whatever could not be a secret. */
export function readInvitationSecret(value: unknown): string | null {
  return typeof value === 'string' && SHAPE.test(value) ? value : null
}
