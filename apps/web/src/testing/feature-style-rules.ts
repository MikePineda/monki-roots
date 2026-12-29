import type { AppSource } from './app-sources'
import { markupOf } from './template-markup'
import { readTypeScript } from './typescript-source'

/** The ui-kit components that sit on a native `<button>`. */
const BUTTON_COMPONENTS = [
  'rt-button',
  'rt-disclosure',
  'rt-list-row',
  'rt-option',
  'rt-person-chip',
  'rt-person-row',
  'rt-ranked-bar',
  'rt-ranked-line',
  'rt-round-button',
]
const RAW_ELEMENTS = ['input', 'select', 'textarea', 'svg', 'img']
const STYLE_PROPERTIES = ['styles', 'styleUrl', 'styleUrls']
/** Attributes a person reads or hears. */
const COPY_ATTRIBUTES = ['aria-label', 'title', 'alt', 'placeholder', 'heading', 'label']

/**
 * Generic families are allowed: only the token file knows which fonts the app uses. The name
 * of a font file is not the name of a family: the page asks for its two files early.
 */
const TYPE_RULES: [string, RegExp][] = [
  [
    'font family',
    /font-family\s*:|fontFamily|\bfont-\[|fraunces(?!-)|nunito sans|libre caslon|source sans/i,
  ],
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
  if (path.endsWith('.html')) return [text]
  return readTypeScript(text)
    .properties.filter(({ name }) => name === 'template')
    .flatMap((property) => property.text ?? [])
}

/** `class`, `[class]`, `[class.active]`, `[attr.class]` or `[ngClass]`; the same for `style`. */
function sets(attribute: string, what: 'class' | 'style'): boolean {
  return (
    [what, `[attr.${what}]`, `[ng${what}]`].includes(attribute) || attribute.startsWith(`[${what}`)
  )
}

/** A `class` or `style` entry of an object, as in `host: { class: 'p-4' }`. */
function isStyleProperty({ name }: { name: string }): boolean {
  const property = name.toLowerCase()
  return (['class', 'style'] as const).some(
    (what) => sets(property, what) || property.startsWith(`${what}.`)
  )
}

/**
 * "Features never style": what a feature or layout does that only the ui-kit
 * may do. Features compose rt-* components, the layout primitives and plain
 * semantic elements, so a redesign touches tokens and shared/ui only.
 */
export function styleViolations(source: AppSource): string[] {
  const found = new Set<string>()
  if (source.path.endsWith('.ts')) {
    const { properties } = readTypeScript(source.text)
    if (properties.some(({ name }) => STYLE_PROPERTIES.includes(name)))
      found.add('component styles')
    if (properties.some(isStyleProperty)) found.add('host class or style')
  }
  for (const { name, attributes } of templatesOf(source).flatMap(
    (text) => markupOf(text).elements
  )) {
    for (const [attribute, value] of attributes) {
      // An object in a binding: `[inputs]="{ class: 'p-4' }"`.
      if (readTypeScript(`(${value})`).properties.some(isStyleProperty)) {
        found.add('host class or style')
      }
      if (sets(attribute, 'class')) found.add('class attribute')
      if (sets(attribute, 'style')) found.add('inline style')
    }
    if (name === 'style') found.add('style element')
    if (name === 'button' && !BUTTON_COMPONENTS.some((component) => attributes.has(component))) {
      found.add('raw button')
    }
    if (RAW_ELEMENTS.includes(name)) found.add('raw control or image')
  }
  return [...found]
}

/** Text a person would read that is written in the template instead of a catalog. */
export function hardcodedCopy(template: string): string[] {
  const { elements, texts } = markupOf(template)
  const attributes = elements.flatMap(({ attributes: all }) =>
    COPY_ATTRIBUTES.flatMap((name) => all.get(name) ?? [])
  )
  const copy = [...attributes, ...texts]
    .filter((text) => /\p{L}/u.test(text))
    // Only what is read: no spaces or loose marks around it.
    .map((text) => text.replace(/^[^\p{L}\p{N}]+/u, '').replace(/[^\p{L}\p{N}]+$/u, ''))
  return [...new Set(copy)]
}
