import type { TreeData } from '@monkiroots/shared'
import { smallTree, type SmallTreePlace } from '@monkiroots/shared/testing'

const place = (
  id: string,
  name: string,
  countryCode: string | null,
  approximate = false
): SmallTreePlace => ({ id, name, lat: null, lng: null, countryCode, approximate })

const at = (placeId: string, year: number | null = null) => ({
  year,
  formal: null,
  original: year === null ? null : String(year),
  placeId,
})

/**
 * An invented family born in six countries on three continents: one is a
 * microstate, one an island, one is only a guess, and there is a place too broad
 * for any country. `nobodyKnows` has no place at all.
 */
export function travellingFamily(): TreeData {
  return smallTree(
    {
      root: { father: 'dad', mother: 'mum', living: true, givenName: 'Zelpha' },
      dad: { father: 'grandpa', mother: 'grandma', born: at('mx', 1950), givenName: 'Krellan' },
      mum: { father: 'mumsDad', mother: 'nobodyKnows', born: at('mx', 1955), givenName: 'Quorina' },
      grandpa: { father: 'spaniard', born: at('mx', 1920), givenName: 'Quimbo' },
      grandma: { father: 'maltese', born: at('mx', 1899), givenName: 'Brisella' },
      mumsDad: {
        father: 'moroccan',
        mother: 'romanLady',
        born: at('es', 1890),
        givenName: 'Yortu',
      },
      nobodyKnows: { givenName: 'Ombria', born: 1892 },
      spaniard: { father: 'wanderer', born: at('es', 1870), givenName: 'Feldrin' },
      maltese: { born: at('mt', 1860), givenName: 'Tavrik' },
      moroccan: { born: at('ma', 1855), givenName: 'Zorvan' },
      romanLady: { mother: 'guessed', born: at('va', 1862), givenName: 'Krellia' },
      wanderer: { born: at('empire', 1840), givenName: 'Brundel' },
      guessed: { father: 'undated', born: at('fr?', 1835), givenName: 'Yolzi' },
      undated: { born: at('es'), givenName: 'Ombrax' },
    },
    {
      places: [
        place('mx', 'Port Glimmer, México', 'MX'),
        place('es', 'Vexmouth, España', 'ES'),
        place('mt', 'Tarn Hollow, Malta', 'MT'),
        place('ma', 'Zandria, Marruecos', 'MA'),
        place('va', 'Ciudad del Vaticano', 'VA'),
        place('fr?', 'cerca de Lower Fizz, Francia', 'FR', true),
        place('empire', 'Quarzelia, Imperio Romano', null),
      ],
    }
  )
}
