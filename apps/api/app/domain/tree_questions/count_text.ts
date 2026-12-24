/** Above this a count of paths is only a size: a collapsed tree gives thousands of digits. */
const LONGEST_EXACT = 24

/** A count without a limit as text, since JSON has no such number: `12`, or `about 1.23e57`. */
export function countText(count: bigint): string {
  const digits = count.toString()
  if (digits.length <= LONGEST_EXACT) return digits
  return `about ${digits[0]}.${digits.slice(1, 3)}e${digits.length - 1}`
}
