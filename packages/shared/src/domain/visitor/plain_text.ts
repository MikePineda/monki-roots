/** Every way of ending a line besides `\n`: of old machines, of pages, of paragraphs. */
const LINE_ENDS = /\r\n|[\r\v\f\u0085\u2028\u2029]/g

/** The two joiners of zero width: one asks two letters to join, the other to stay apart. */
const JOINERS = String.raw`\u200C\u200D`

/** Format characters that draw something: the signs of a number, of a year, of the end of a verse. */
const SIGNS_THAT_ARE_SEEN = String.raw`\u0600-\u0605\u06DD\u070F\u0890\u0891\u08E2\u{110BD}\u{110CD}`

/**
 * What nobody sees and a text can still carry: control characters, which a terminal
 * obeys; format characters, among them the zero width ones, the marks that turn the
 * direction of the text around and the tag characters that spell a second text;
 * private use, half a surrogate pair and code points that are no character; whatever
 * a program is told to draw as nothing (the fillers); and two symbols that are a blank
 * by design. The joiners and the selectors of a variation are not in it: a word may
 * need one, and `OUT_OF_PLACE` says where.
 */
const UNSEEN = new RegExp(
  String.raw`(?![${JOINERS}\p{Variation_Selector}${SIGNS_THAT_ARE_SEEN}])` +
    String.raw`[\p{Cc}\p{Cf}\p{Co}\p{Cs}\p{Default_Ignorable_Code_Point}\p{Noncharacter_Code_Point}\u2800\u{1D159}]`,
  'gu'
)

/**
 * The scripts whose words are written with a joiner: without it a Persian plural, a
 * Sinhala or a Marathi cluster, a Malayalam ending read as other letters. In any other
 * script a joiner changes nothing that is seen, so it has no place there.
 */
const WRITTEN_WITH_JOINERS = `[${[
  ...['Arabic', 'Syriac', 'Nko', 'Mongolian', 'Devanagari', 'Bengali', 'Gurmukhi', 'Gujarati'],
  ...['Oriya', 'Tamil', 'Telugu', 'Kannada', 'Malayalam', 'Sinhala', 'Myanmar', 'Khmer'],
]
  .map((script) => String.raw`\p{Script_Extensions=${script}}`)
  .join('')}]`

/**
 * Where a joiner is part of a word: between a letter or a mark and a letter, both of
 * such a script. And two ways of writing that put it elsewhere: the Bengali ya below a
 * ra, where it stands before the mark that joins, and the Malayalam endings of before
 * the chillu letters, where it closes the word after that mark. No mark follows a
 * joiner but that Bengali one, so no joiner splits a pile of marks in two.
 */
const JOINER_IN_A_WORD = [
  String.raw`(?<=(?=[\p{L}\p{M}])${WRITTEN_WITH_JOINERS})[${JOINERS}](?=\p{L})(?=${WRITTEN_WITH_JOINERS})`,
  String.raw`(?<=\u09B0)\u200D(?=\u09CD)`,
  String.raw`(?<=(?=\p{L})\p{Script=Malayalam}\u0D4D)\u200D(?!\p{M})`,
].join('|')

/**
 * Where a selector chooses a form that is written: right after an ideograph, or after a
 * letter of the three scripts that have such forms. One for each character.
 */
const SELECTOR_ON_A_LETTER = String.raw`(?<=\p{Ideographic}|(?=\p{L})[\p{Script=Mongolian}\p{Script=Myanmar}\p{Script=Phags_Pa}])\p{Variation_Selector}`

/** A joiner or a selector anywhere else: at a start or an end, in a run, beside a space or a sign. */
const OUT_OF_PLACE = new RegExp(
  String.raw`(?!${JOINER_IN_A_WORD}|${SELECTOR_ON_A_LETTER})[${JOINERS}\p{Variation_Selector}]`,
  'gu'
)

/** Every character that is a space, the wide and the thin ones too. */
const SPACE = /\p{Zs}/gu

/** A mark with no character before it to sit on: it would sit on whatever is printed before. */
const MARKS_ON_NOTHING = /(^| )\p{M}+/gu

/**
 * How many marks a character carries. The tallest Tibetan stack has that many, Burmese
 * and pointed Hebrew have five, and a pile climbs over other lines.
 */
const MAX_MARKS = 8
const MARKS_PILED = new RegExp(String.raw`(\p{M}{${MAX_MARKS}})\p{M}+`, 'gu')

/**
 * What somebody typed, as plain text and nothing else: no `<` or `>`, so that nothing
 * kept can ever be read as markup; no character that nobody sees, so that a terminal
 * that prints it obeys nothing and two texts that look the same are the same; one
 * ordinary space where there were spaces of any kind, and none around it; eight marks
 * on a character at most. With `lines`, the ends of lines stay, two in a row at most.
 * `null` for what is not a text or has more than `max` characters once it is clean;
 * a text with nothing to see in it is `''`.
 *
 * A joiner and a selector of a variation stay only where a word is written with them
 * (`JOINER_IN_A_WORD`, `SELECTOR_ON_A_LETTER`). The price: an emoji made of several
 * joined ones comes apart into them.
 */
export function plainText(value: unknown, max: number, lines = false): string | null {
  // Before any work: a clean text is never longer than what was typed.
  if (typeof value !== 'string' || value.length > max * 8) return null
  const cleaned = value
    .replace(LINE_ENDS, '\n')
    .split('\n')
    .map((line) =>
      line
        .replaceAll('\t', ' ')
        .replace(UNSEEN, '')
        .replaceAll('<', '')
        .replaceAll('>', '')
        .replace(SPACE, ' ')
        // Taken apart, so that a mark is a mark whichever way it was typed.
        .normalize('NFD')
        .replace(OUT_OF_PLACE, '')
        .replace(MARKS_ON_NOTHING, '$1')
        .replace(MARKS_PILED, '$1')
        // Once more: a mark that went away may have been what kept a joiner in its place.
        .replace(OUT_OF_PLACE, '')
        .replace(/ +/g, ' ')
        .trim()
        .normalize('NFC')
    )
  const text = lines
    ? cleaned
        .join('\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim()
    : cleaned.filter((line) => line !== '').join(' ')
  return [...text].length > max ? null : text
}
