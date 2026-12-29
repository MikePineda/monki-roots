/** What a terminal obeys or nobody sees, and every space that is not the ordinary one. */
const UNSEEN =
  /[\p{C}\p{Zl}\p{Zp}\p{Default_Ignorable_Code_Point}\u00A0\u1680\u2000-\u200A\u202F\u205F\u2800\u3000]/gu

/** A mark at the start, or after something printed with a `\`: it would sit on a sign of ours. */
const MARK_ON_A_SIGN = /(^|\\.|\})(\p{M}+)/gu

const number = (character: string) => `\\u{${character.codePointAt(0)?.toString(16)}}`

/**
 * What somebody typed, for a command to print among its own words: on one line and
 * between two quotes that nothing typed can close, because a quote typed is `\"` and
 * a `\` typed is `\\`. An end of line is `\n`, and whatever would be obeyed or not
 * seen is its number, as `\u{1b}`. So a text that copies the words of a command is
 * still read as a text.
 */
export function quotedText(text: string): string {
  const printed = text
    .replaceAll('\\', '\\\\')
    .replaceAll('"', String.raw`\"`)
    .replaceAll('\n', String.raw`\n`)
    .replaceAll('\r', String.raw`\r`)
    .replace(UNSEEN, number)
    .replace(MARK_ON_A_SIGN, (_, before: string, marks: string) =>
      [before, ...[...marks].map(number)].join('')
    )
  return `"${printed}"`
}
