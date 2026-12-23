import type { AppSource } from './app-sources'

/** The ui-kit components that sit on a native `<button>`. */
const RAW_BUTTON = /<button\b(?![^>]*\srt-(?:button|list-row|person-chip)\b)/

/** Generic families are allowed: only the token file knows which fonts the app uses. */
const TYPE_RULES: [string, RegExp][] = [
  ['font family', /font-family\s*:|fontFamily|\bfont-\[|libre caslon|source sans/i],
  ['pixel font size', /font-size\s*:\s*[\d.]+px|\bfont\s*:[^;{}]*\d+px|\btext-\[[\d.]+px\]/i],
]

const RAW_COLOUR =
  /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(/i
const NAMED_COLOUR =
  /(?:\b(?:color|background|fill|stroke|outline|border)(?:-[a-z]+)*\s*(?::|=\s*["'])[^;"'}]*|-\[)\b(?:black|white|gr[ae]y|red|green|blue|yellow|orange|purple|pink|brown|gold|ivory|beige)\b/i

/** What a file outside src/tokens.css says that only the tokens may say. */
export function tokenViolations(text: string): string[] {
  return [
    ...(RAW_COLOUR.test(text) || NAMED_COLOUR.test(text) ? ['raw colour'] : []),
    ...TYPE_RULES.filter(([, rule]) => rule.test(text)).map(([name]) => name),
  ]
}

/** The templates of a source: a whole .html file, or its inline `template:`. */
export function templatesOf({ path, text }: AppSource): string[] {
  return path.endsWith('.html')
    ? [text]
    : [...text.matchAll(/template:\s*(?:`([\s\S]*?)`|'([^']*)'|"([^"]*)")/g)].map(
        (match) => match[1] ?? match[2] ?? match[3]
      )
}

/**
 * Replaces until nothing is left to replace: taking a piece out can join what
 * was around it into a new one, as in `<!<!-- -->-- … -->`.
 */
function replaceUntilStable(text: string, pattern: RegExp, replacement: string): string {
  let before: string
  do {
    before = text
    text = text.replace(pattern, replacement)
  } while (text !== before)
  return text
}

const withoutComments = (template: string) => replaceUntilStable(template, /<!--[\s\S]*?-->/g, '')

/**
 * "Features never style": what a feature or layout does that only the ui-kit
 * may do. Features compose rt-* components, the layout primitives and plain
 * semantic elements, so a redesign touches tokens and shared/ui only.
 */
export function styleViolations(source: AppSource): string[] {
  const found: string[] = []
  if (source.path.endsWith('.ts')) {
    if (/\b(?:styles|styleUrls?)\s*:/.test(source.text)) found.push('component styles')
    if (/['"]?\[?(?:class|style)(?:\.[\w-]+)?\]?['"]?\s*:\s*['"`]/.test(source.text)) {
      found.push('host class or style')
    }
  }
  // With and without comments, so that a comment can neither hide nor split a style.
  for (const template of templatesOf(source).flatMap((text) => [text, withoutComments(text)])) {
    if (/\s(?:class|\[class[^\]]*\]|\[ngClass\]|\[attr\.class\])\s*=/.test(template)) {
      found.push('class attribute')
    }
    if (/\s(?:style|\[style[^\]]*\]|\[ngStyle\]|\[attr\.style\])\s*=/.test(template)) {
      found.push('inline style')
    }
    if (/<style\b/.test(template)) found.push('style element')
    if (RAW_BUTTON.test(template)) found.push('raw button')
    if (/<(?:input|select|textarea|svg|img)\b/.test(template)) found.push('raw control or image')
  }
  return [...new Set(found)]
}

/** Text a person would read that is written in the template instead of a catalog. */
export function hardcodedCopy(template: string): string[] {
  const attributes = [
    ...template.matchAll(/\s(?:aria-label|title|alt|placeholder|heading|label)="([^"]+)"/g),
  ].map((match) => match[1])
  const withoutBindings = replaceUntilStable(withoutComments(template), /\{\{[\s\S]*?\}\}/g, '')
  const texts = replaceUntilStable(withoutBindings, /<(?:"[^"]*"|'[^']*'|[^'">])*>/g, '\n')
    // Control flow: `@if (…) {`, `} @else {`, `@for (…; track …) {`.
    .replace(/@(?:else\s+if|if|for|switch|case|let)\b[^\n{]*\{?/g, '')
    .replace(/@(?:else|empty|default|defer|placeholder|loading|error)\b/g, '')
    .split('\n')
    .map((line) => line.replace(/[{}]/g, '').trim())
  return [...attributes, ...texts].filter((text) => /\p{L}/u.test(text))
}
