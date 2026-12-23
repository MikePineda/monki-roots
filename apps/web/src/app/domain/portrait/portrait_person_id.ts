/** What fits in the name of a file of the portrait pack next to `.webp`. */
const MAX_BYTES = 95

/** Control characters, separators, and half of a character, which no address can hold. */
const NOT_IN_AN_ID = /[\p{Cc}\p{Surrogate}/\\]|\.\./u

/**
 * The id rule of the portrait pack (docs/CONTRACTS.md). An id that breaks it has no image
 * on the server, and in an address it could mean another one: `..` goes up a folder.
 */
export function isPortraitPersonId(personId: string): boolean {
  return (
    personId !== '' &&
    personId.trim() === personId &&
    !personId.startsWith('.') &&
    !NOT_IN_AN_ID.test(personId) &&
    new TextEncoder().encode(personId).length <= MAX_BYTES
  )
}
