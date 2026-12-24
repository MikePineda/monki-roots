/**
 * The page of a person in the app, for whoever is not in it. The web has its own
 * addresses, because nothing of this package is in its first download, and a test
 * there keeps the two the same.
 */
export function personAddress(slug: string, personId: string): string {
  return `/t/${encodeURIComponent(slug)}/persona/${encodeURIComponent(personId)}`
}
