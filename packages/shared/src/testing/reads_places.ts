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
  return READS.test(source.replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, ''))
}
