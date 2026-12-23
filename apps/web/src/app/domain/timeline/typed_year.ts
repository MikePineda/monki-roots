const PLAIN = /^([-−]?)\s*(\d{1,4})$/
const BEFORE = /^(\d{1,4})\s*(?:a\.?\s*(?:de\s*)?c\.?|b\.?\s*c\.?(?:\s*e\.?)?)$/i
const AFTER = /^(\d{1,4})\s*(?:d\.?\s*(?:de\s*)?c\.?|a\.?\s*d\.?|c\.?\s*e\.?)$/i

/** The signed year somebody typed: "1650", "50 a. C.", "50 BC", "-50"; else `null`. */
export function typedYear(text: string): number | null {
  const typed = text.trim()
  const plain = PLAIN.exec(typed)
  const before = BEFORE.exec(typed)
  const year = Number(plain?.[2] ?? before?.[1] ?? AFTER.exec(typed)?.[1] ?? 0)
  if (year === 0) return null
  return before !== null || (plain !== null && plain[1] !== '') ? -year : year
}
