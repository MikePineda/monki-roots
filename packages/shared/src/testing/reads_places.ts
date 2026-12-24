/**
 * Every way to the places of a tree without `eventPlace`: `placesById`, `tree.places`,
 * `tree['places']`, and `{ places }` taken out of something. A signal called `places()` and
 * a spread `...places` are none. It reads the text and knows no types, so it does not see a
 * tree gone over with `Object.values`, and it takes `report.places` for a tree: that file
 * goes in the list of whoever asks.
 */
const READS =
  /\bplacesById\b|(?<!\.\.)\.places\b(?!\()|\[\s*['"`]places['"`]\s*\]|\{[^{}]*\bplaces\b[^{}]*\}\s*(?:=(?!>)|:|\)\s*(?:=>|\{))/

/** Whether a source file may read a place around the rule of those out of their time. */
export function readsPlaces(source: string): boolean {
  return READS.test(withoutComments(source))
}

/**
 * Whether it reads what the owner says of an event, which only `eventPlace` weighs. The
 * type of the field, which is only a declaration, counts too.
 */
export function readsCorrections(source: string): boolean {
  return /\bcorrectedCountry\b/.test(withoutComments(source))
}

/** The source without block comments and without the lines that are only a comment. */
function withoutComments(source: string): string {
  let code = ''
  let from = 0
  for (;;) {
    const open = source.indexOf('/*', from)
    const close = open === -1 ? -1 : source.indexOf('*/', open + 2)
    if (close === -1) break
    code += source.slice(from, open)
    from = close + 2
  }
  return (code + source.slice(from))
    .split('\n')
    .filter((line) => !line.trimStart().startsWith('//'))
    .join('\n')
}
