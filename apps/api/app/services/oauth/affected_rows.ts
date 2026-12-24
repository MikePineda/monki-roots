/**
 * How many rows a write changed. Lucid promises a list with the number and, on
 * SQLite, answers the number alone.
 */
export function affectedRows(result: unknown): number {
  return Number(Array.isArray(result) ? result[0] : result)
}
