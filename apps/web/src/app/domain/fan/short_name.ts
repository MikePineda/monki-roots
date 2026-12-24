import type { PersonRef } from '../tree/person_ref'

/** What fits in a sector, the fullest first: "María Inés", "María", "M. I." Empty when nobody wrote a name. */
export function shortNames({ name, givenName }: Pick<PersonRef, 'name'> & { givenName: string }) {
  const words = (givenName.trim() || name.trim()).split(/\s+/).filter((word) => word !== '')
  if (words.length === 0) return []
  return [...new Set([words.join(' '), words[0], initials(name.trim() || givenName)])]
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter((word) => /^\p{Lu}/u.test(word))
    .slice(0, 2)
    .map((word) => `${[...word][0]}.`)
    .join('\u00a0')
}

/** "ZG", for the frame of a portrait that nobody has: one or two letters, empty without a name. */
export function monogram(name: string): string {
  const letters = initials(name).replace(/[.\s]/gu, '')
  return letters || (/\p{L}/u.exec(name)?.[0].toLocaleUpperCase() ?? '')
}

/** Given name and first surname, the fullest first. Empty when one of the two is missing. */
export function cardNames({
  givenName,
  surname,
}: {
  givenName: string
  surname: string | null
}): string[] {
  const words = givenName.trim().split(/\s+/)
  if (words[0] === '' || surname === null) return []
  return [...new Set([`${words.join(' ')} ${surname}`, `${words[0]} ${surname}`])]
}
