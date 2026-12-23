/** Readers for values parsed from a file: whatever their type says, they may be anything. */

export type UntrustedRecord = Record<string, unknown>

export function asRecord(value: unknown): UntrustedRecord | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as UntrustedRecord)
    : null
}

/** An absent or malformed list reads as an empty one. */
export function asList(value: unknown): readonly unknown[] {
  return Array.isArray(value) ? value : []
}

/** The text without surrounding spaces, or `null` when there is none. */
export function asText(value: unknown): string | null {
  return typeof value === 'string' ? value.trim() || null : null
}

/** The id that a `{ resourceId }` reference names. */
export function asReference(value: unknown): string | null {
  return asText(asRecord(value)?.resourceId)
}

/** Whether `value` is the GEDCOM X type `name`, e.g. `http://gedcomx.org/Birth`. */
export function isGedcomxType(value: unknown, name: string): boolean {
  return value === `http://gedcomx.org/${name}`
}
