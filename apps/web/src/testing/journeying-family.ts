import type { TreeData } from '@monkiroots/shared'
import { smallTree } from '@monkiroots/shared/testing'

const at = (placeId: string, year: number | null = null) => ({
  ...{ year, formal: year === null ? null : `+${year}`, original: null, placeId },
})
const place = (id: string, countryCode: string | null, point: [number, number] | null) => ({
  ...{ id, name: `Quarzel ${id}`, countryCode },
  ...{ lat: point?.[0] ?? null, lng: point?.[1] ?? null },
})

/**
 * An invented family that comes from Mexico, before from Spain and before from Portugal, six
 * generations in all. Every difficulty is there once: an approximate country, a country
 * without a point, somebody without a place, and a founder reached by two paths.
 */
export function journeyingFamily(): TreeData {
  return smallTree(
    {
      root: { father: 'dad', mother: 'mum', born: at('mx1', 1990), givenName: 'Zelpha' },
      dad: { father: 'ff', mother: 'fm', born: at('mx1', 1960), givenName: 'Krellan' },
      mum: { father: 'mf', mother: 'mm', born: at('mx2', 1962), givenName: 'Quorina' },
      ff: { father: 'fff', mother: 'ffm', born: at('mx1', 1930), givenName: 'Yortu' },
      fm: { father: 'fmf', born: at('mx2', 1932), givenName: 'Ombria' },
      mf: { father: 'mff', born: at('mx1', 1931), givenName: 'Feldrin' },
      mm: { born: 1935, givenName: 'Yolzi' },
      fff: { father: 'ffff', mother: 'fffm', born: at('es1', 1900), givenName: 'Tavrik' },
      ffm: { father: 'ffmf', born: at('mx1', 1901), givenName: 'Brisella' },
      fmf: { born: at('mx1', 1899), givenName: 'Quimbo' },
      // Only the most likely country.
      mff: { father: 'ffff', born: at('fr?', 1902), givenName: 'Zorvan' },
      ffff: { father: 'pt', mother: 'es', born: at('es1', 1870), givenName: 'Brundel' },
      fffm: { born: at('es2', 1872), givenName: 'Krellia' },
      ffmf: { born: at('mx1', 1868), givenName: 'Ombrax' },
      pt: { father: 'myth', born: at('pt', 1840), givenName: 'Glimmo' },
      es: { born: at('es3', 1842), givenName: 'Feldora' },
      myth: { born: at('pt', 1400), givenName: 'Vexor' },
    },
    {
      places: [
        place('mx1', 'MX', [20, -100]),
        place('mx2', 'MX', [17, -97]),
        place('es1', 'ES', [40, -4]),
        place('es2', 'ES', [37, -6]),
        place('es3', 'ES', null),
        place('pt', 'PT', [39, -8]),
        { ...place('fr?', 'FR', [47, 2]), approximate: true },
      ],
    }
  )
}

/** The same family where the owner says in which country `fff` and `mff` were born, or doubts it. */
export function correctedJourney(correctedCountry: string | null): TreeData {
  const tree = journeyingFamily()
  for (const { id, birth } of tree.persons) {
    if (['fff', 'mff'].includes(id)) Object.assign(birth!, { correctedCountry })
  }
  return tree
}
