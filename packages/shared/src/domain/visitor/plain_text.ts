/** Every way of ending a line besides `\n`: of old machines, of pages, of paragraphs. */
const LINE_ENDS = /\r\n|[\r\v\f\u0085\u2028\u2029]/g

/**
 * What nobody sees and a text can still carry: control characters, which a terminal
 * obeys; format characters, among them the zero width ones, the marks that turn the
 * direction of the text around and the tag characters that spell a second text;
 * private use, half a surrogate pair and code points that are no character; whatever
 * a program is told to draw as nothing (the selectors of a variation, the fillers);
 * and two symbols that are a blank by design.
 */
const UNSEEN =
  /[\p{Cc}\p{Cf}\p{Co}\p{Cs}\p{Default_Ignorable_Code_Point}\p{Noncharacter_Code_Point}\u2800\u{1D159}]/gu

/** Every character that is a space, the wide and the thin ones too. */
const SPACE = /\p{Zs}/gu

/** A mark with no character before it to sit on: it would sit on whatever is printed before. */
const MARKS_ON_NOTHING = /(^| )\p{M}+/gu

/** How many marks a character carries. No language writes more, and a pile climbs over other lines. */
const MAX_MARKS = 4
const MARKS_PILED = new RegExp(String.raw`(\p{M}{${MAX_MARKS}})\p{M}+`, 'gu')

/**
 * What somebody typed, as plain text and nothing else: no `<` or `>`, so that nothing
 * kept can ever be read as markup; no character that nobody sees, so that a terminal
 * that prints it obeys nothing and two texts that look the same are the same; one
 * ordinary space where there were spaces of any kind, and none around it; four marks
 * on a character at most. With `lines`, the ends of lines stay, two in a row at most.
 * `null` for what is not a text or has more than `max` characters once it is clean;
 * a text with nothing to see in it is `''`.
 *
 * The price: an emoji made of several joined ones comes apart into them.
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
        .replace(MARKS_ON_NOTHING, '$1')
        .replace(MARKS_PILED, '$1')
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
