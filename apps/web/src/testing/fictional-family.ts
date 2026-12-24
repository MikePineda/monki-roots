import {
  encodeCompactSnapshot,
  encodeSnapshot,
  type TreeData,
  type TreeSnapshot,
} from '@monkiroots/shared'
import { smallTree } from '@monkiroots/shared/testing'

const place = (year: number, placeId: string) => ({
  year,
  formal: `+${String(year).padStart(4, '0')}`,
  original: String(year),
  placeId,
})

/**
 * An invented family with one of each difficulty: `founder` is reached by two
 * paths, `undated` has no year, `myth` is older than the legend cutoff.
 */
export function fictionalFamily(): TreeData {
  return smallTree(
    {
      root: {
        father: 'dad',
        mother: 'mum',
        gender: 'female',
        living: true,
        givenName: 'Zelpha',
        surname: 'Glimworth',
      },
      brother: {
        father: 'dad',
        mother: 'mum',
        gender: 'male',
        born: 1985,
        givenName: 'Tavrik',
        surname: 'Glimworth',
      },
      halfSister: {
        father: 'dad',
        mother: 'other',
        gender: 'female',
        born: 1970,
        givenName: 'Ombria',
        surname: 'Glimworth',
      },
      dad: {
        father: 'grandpa',
        mother: 'grandma',
        born: place(1950, 'P1'),
        sources: 2,
        givenName: 'Krellan',
        surname: 'Glimworth',
      },
      mum: { father: 'mumsDad', born: 1955, givenName: 'Quorina', surname: 'Ñandrél' },
      grandpa: {
        father: 'founder',
        born: place(1920, 'P1'),
        died: 1990,
        sources: 1,
        givenName: 'Íñigo',
        surname: 'Glimworth',
      },
      grandma: { born: 1922, givenName: 'Brisella', surname: 'Skrindle' },
      mumsDad: { father: 'founder', born: 1925, givenName: 'Yortu', surname: 'Ñandrél' },
      founder: { father: 'undated', born: 1890, givenName: 'Quimbo', surname: 'Vexlantis' },
      undated: { father: 'myth', givenName: 'Feldrin', surname: 'Vexlantis' },
      myth: { born: 1100, givenName: 'Zorvan', surname: 'Tarnablix' },
    },
    {
      places: [{ id: 'P1', name: 'Port Glimmer', lat: 10, lng: 20, countryCode: 'XA' }],
      couples: [{ person1Id: 'dad', person2Id: 'mum', marriage: place(1978, 'P1') }],
      links: [
        {
          childId: 'root',
          parentId: 'grandma',
          role: 'mother',
          lineage: 'adoptive',
          preferred: false,
        },
      ],
    }
  )
}

/** What the server sends, which also has what the owner says of the places. */
export function servedSnapshot(tree: TreeData): TreeSnapshot {
  // The type of what is asked for is that of the first format; the core reads both.
  return encodeCompactSnapshot(tree, '2026-01-01T00:00:00Z') as unknown as TreeSnapshot
}

export function fictionalSnapshot(
  tree = fictionalFamily(),
  generatedAt = '2026-01-01T00:00:00Z'
): TreeSnapshot {
  return encodeSnapshot(tree, generatedAt)
}
