import type { LifeEvent, Person, Place, TreeData } from '@monkiroots/shared'

export interface UnmistakableLiving {
  tree: TreeData
  /** Given names, surnames, places, titles and occupations of the living, each of them once in the tree. */
  words: string[]
  /** Their years of birth: nothing happened to any of the dead in one of them. */
  years: number[]
}

/**
 * The same tree where nothing recorded about the living is recorded about anybody
 * else. A synthetic tree has few names and few years, and a card may tell those of
 * the dead: only something of their own tells whether a text speaks of the living.
 */
export function withUnmistakableLiving(tree: TreeData): UnmistakableLiving {
  const words: string[] = []
  const years: number[] = []
  const places: Place[] = []
  const taken = new Set(
    [
      ...tree.persons.filter(({ living }) => !living).flatMap(({ birth, death }) => [birth, death]),
      ...tree.couples.map(({ marriage }) => marriage),
    ].flatMap((event) => event?.year ?? [])
  )
  const persons = tree.persons.map((person, at): Person => {
    if (!person.living) return person
    const word = (text: string) => {
      words.push(`${text}${at}x`)
      return `${text}${at}x`
    }
    const [givenName, surname] = [word('Vivaldo'), word('Ocultez')]
    let year = person.birth?.year ?? 1990
    while (taken.has(year)) year++
    taken.add(year)
    years.push(year)
    const [lat, lng] = [((at * 37) % 120) - 60, ((at * 71) % 340) - 170]
    places.push({
      ...{ id: `hidden${at}`, name: word('Escondite'), standardName: null },
      ...{ lat, lng, countryCode: 'XE', precision: 'locality', approximate: false },
    })
    const birth: LifeEvent = {
      ...{ year, formal: `+${year}-05-04`, original: `4 May ${year}`, placeId: `hidden${at}` },
    }
    return {
      ...{ ...person, givenName, surname, displayName: `${givenName} ${surname}`, birth },
      ...{ titles: [word('Marqués')], occupations: [word('Vigía')] },
    }
  })
  return { tree: { ...tree, persons, places: [...tree.places, ...places] }, words, years }
}
