import type { AppSource } from './app-sources'

/** The templates of a source: a whole .html file, or its inline `template:`. */
export function templatesOf({ path, text }: AppSource): string[] {
  return path.endsWith('.html')
    ? [text]
    : [...text.matchAll(/template:\s*(?:`([\s\S]*?)`|'([^']*)'|"([^"]*)")/g)].map(
        (match) => match[1] ?? match[2] ?? match[3]
      )
}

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
  for (const template of templatesOf(source)) {
    if (/\s(?:class|\[class[^\]]*\]|\[ngClass\]|\[attr\.class\])\s*=/.test(template)) {
      found.push('class attribute')
    }
    if (/\s(?:style|\[style[^\]]*\]|\[ngStyle\]|\[attr\.style\])\s*=/.test(template)) {
      found.push('inline style')
    }
    if (/<style\b/.test(template)) found.push('style element')
    if (/<button\b(?![^>]*\srt-button\b)/.test(template)) found.push('raw button')
    if (/<(?:input|select|textarea|svg|img)\b/.test(template)) found.push('raw control or image')
  }
  return found
}

/** Text a person would read that is written in the template instead of a catalog. */
export function hardcodedCopy(template: string): string[] {
  const attributes = [
    ...template.matchAll(/\s(?:aria-label|title|alt|placeholder|heading|label)="([^"]+)"/g),
  ].map((match) => match[1])
  const texts = template
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\{\{[\s\S]*?\}\}/g, '')
    .replace(/<(?:"[^"]*"|'[^']*'|[^'">])*>/g, '\n')
    // Control flow: `@if (…) {`, `} @else {`, `@for (…; track …) {`.
    .replace(/@(?:else\s+if|if|for|switch|case|let)\b[^\n{]*\{?/g, '')
    .replace(/@(?:else|empty|default|defer|placeholder|loading|error)\b/g, '')
    .split('\n')
    .map((line) => line.replace(/[{}]/g, '').trim())
  return [...attributes, ...texts].filter((text) => /\p{L}/u.test(text))
}
