import type { TreeData } from '@monkiroots/shared'
import { smallTree } from '@monkiroots/shared/testing'

/** What was written names the wrong country, and no standardised text says it apart. */
export const MISPLACED = 'Zandrobar, Quarzel, Brasil'

/**
 * One line of four through the father's father. `recent` (1700) and `old` (500) were born
 * and died in the very same place, a town of Brazil: right for the first, and for the
 * second the namesake of a kingdom of the old world.
 */
export function misplacedFamily(): TreeData {
  const at = (year: number, placeId: string) => ({
    ...{ year, formal: null, original: String(year), placeId },
  })
  const place = (id: string, name: string, countryCode: string, lng: number) => ({
    ...{ id, name, countryCode, lat: 0, lng },
  })
  return smallTree(
    {
      root: { father: 'dad', born: at(1950, 'home'), givenName: 'Zelpha', gender: 'female' },
      dad: { father: 'recent', born: at(1920, 'near'), givenName: 'Krellan', surname: 'Glim' },
      recent: {
        ...{ father: 'old', born: at(1700, 'namesake'), died: at(1750, 'namesake') },
        ...{ givenName: 'Quimbo', surname: 'Tarn' },
      },
      old: {
        ...{ born: at(500, 'namesake'), died: at(550, 'namesake') },
        ...{ givenName: 'Vexador', surname: 'Fizz' },
      },
    },
    {
      places: [
        ...[place('home', 'Vexmouth, Italia', 'IT', 10), place('near', 'Tarn, Italia', 'IT', 12)],
        place('namesake', MISPLACED, 'BR', -50),
      ],
    }
  )
}

/** The same family where the owner says in which country `old` was, or doubts it with `null`. */
export function correctedFamily(correctedCountry: string | null): TreeData {
  const tree = misplacedFamily()
  const { birth, death } = tree.persons.find(({ id }) => id === 'old')!
  for (const event of [birth, death]) Object.assign(event!, { correctedCountry })
  return tree
}

/**
 * The same family with `elder` above `old`, who was born at home in the year 500. Nobody
 * wrote when `elder` was born or died, and both were in that town of Brazil.
 */
export function undatedFamily(): TreeData {
  const { persons, parentLinks, ...tree } = misplacedFamily()
  const old = persons.find(({ id }) => id === 'old')!
  const undated = { year: null, formal: null, original: null, placeId: 'namesake' }
  const names = { givenName: 'Brundel', surname: 'Fizz', displayName: 'Brundel Fizz' }
  return {
    ...tree,
    persons: [
      ...persons.map((person) =>
        person === old ? { ...old, birth: { ...old.birth!, placeId: 'home' }, death: null } : person
      ),
      { ...old, ...names, id: 'elder', birth: { ...undated }, death: { ...undated } },
    ],
    parentLinks: [...parentLinks, { ...parentLinks[0], childId: 'old', parentId: 'elder' }],
  }
}
