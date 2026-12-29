import { readEntrySecret } from './entry_link'

/** What a device keeps of the link it gives to the family: enough to give it again. */
export interface LivingLinkRecord {
  id: number
  /** What the fragment of its address has. The server never tells it twice. */
  secret: string
  /** From this moment on it opens nothing, and nobody keeps it. */
  expiresAt: string
}

export function writeLivingLinkRecord({ id, secret, expiresAt }: LivingLinkRecord): string {
  return JSON.stringify({ id, secret, expiresAt })
}

/** `null` for a text that is no such record, and for a link whose day came. */
export function readLivingLinkRecord(text: string | null, now: Date): LivingLinkRecord | null {
  const { id, secret, expiresAt } = parse(text)
  if (typeof id !== 'number' || typeof secret !== 'string' || typeof expiresAt !== 'string') {
    return null
  }
  // A day that is no date is never later than now.
  const isAlive = Date.parse(expiresAt) > now.getTime()
  return isAlive && readEntrySecret(secret) === secret ? { id, secret, expiresAt } : null
}

function parse(text: string | null): Partial<Record<keyof LivingLinkRecord, unknown>> {
  try {
    return (JSON.parse(text ?? 'null') as object | null) ?? {}
  } catch {
    return {}
  }
}
