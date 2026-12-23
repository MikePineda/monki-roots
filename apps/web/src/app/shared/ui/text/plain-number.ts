/** Figures of one width also space out the points of "50 a. C.", so only numbers get them. */
export function isPlainNumber(text: string): boolean {
  return /^[\d.,\s]+$/.test(text)
}
