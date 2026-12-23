/**
 * The last segment of a fact's type, whatever vocabulary it is from; `null` for
 * a custom one. The type comes from the file and may be of any length, so this
 * reads it once.
 */
export function factKind(type: string): string | null {
  if (type.startsWith('data:')) return null
  return type.slice(Math.max(type.lastIndexOf('/'), type.lastIndexOf('#')) + 1)
}
