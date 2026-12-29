import { isTellingWord } from './name_words'

/** What a married name begins with: "de", and "del" where the surname has an article. */
const OF = ['de', 'del']

/**
 * Where a married name may begin in the words of a typed full name: the last "de" that
 * has a surname after it and a given name and a surname before it. A woman who writes
 * "Carla Wexby de Thorn" may be Carla Wexby, married to somebody called Thorn; she may
 * as well carry a surname with a particle. Nothing tells the two apart, so this is one
 * more way to read the name, never the only one. `null` for a name without such an ending.
 */
export function marriedNameStart(words: readonly string[]): number | null {
  for (let at = words.length - 2; at >= 2; at--) {
    if (OF.includes(words[at]) && words.slice(at + 1).some(isTellingWord)) return at
  }
  return null
}
