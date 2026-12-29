const NUMBER = /^[1-9][0-9]{0,14}$/

/** The number of a row as an address or a flag writes it; `null` for whatever is not one. */
export function readRowId(value: unknown): number | null {
  return typeof value === 'string' && NUMBER.test(value) ? Number(value) : null
}
