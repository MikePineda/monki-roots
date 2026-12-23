import type { ParentLink } from '@monkiroots/shared'

/** The links as an import reads them: a child without preferred parents gets its only set. */
export function importedLinks(links: readonly ParentLink[]): ParentLink[] {
  const decided = new Set(links.filter(({ preferred }) => preferred).map(({ childId }) => childId))
  return links.map((link) => ({ ...link, preferred: link.preferred || !decided.has(link.childId) }))
}
