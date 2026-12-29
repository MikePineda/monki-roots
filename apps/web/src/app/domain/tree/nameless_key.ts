/**
 * The words for somebody whose name a sentence cannot say, as a key of the catalogs: a
 * living person whose name the tree hides, or somebody who died and whom nobody named.
 * The second is never called living.
 */
export function namelessKey(person: { living: boolean }): 'viewer.hidden' | 'viewer.unnamed' {
  return person.living ? 'viewer.hidden' : 'viewer.unnamed'
}
