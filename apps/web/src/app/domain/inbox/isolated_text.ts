/** U+2068 and U+2069: what is between them is laid out by itself, in its own direction. */
const [FIRST_STRONG_ISOLATE, POP_ISOLATE] = ['\u2068', '\u2069']

/**
 * What somebody typed, ready to stand inside a sentence of the app: a name in Hebrew or in
 * Arabic leaves the words and the quotes around it where they were. Neither sign is seen or
 * read aloud.
 */
export function isolatedText(typed: string): string {
  return FIRST_STRONG_ISOLATE + typed + POP_ISOLATE
}
