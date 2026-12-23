import type { Person, TreeData } from '@monkiroots/shared'

/**
 * The same tree where nobody alive shares a name with anybody else. A synthetic tree
 * has few names, and a dead ancestor may be called as on the page: only a
 * name of their own tells whether a text names the living one.
 */
export function withUnmistakableLiving(tree: TreeData): { tree: TreeData; names: string[] } {
  const names: string[] = []
  const persons = tree.persons.map((person, at): Person => {
    if (!person.living) return person
    const [givenName, surname] = [`Vivaldo${at}x`, `Ocultez${at}x`]
    names.push(givenName, surname)
    return { ...person, givenName, surname, displayName: `${givenName} ${surname}` }
  })
  return { tree: { ...tree, persons }, names }
}
