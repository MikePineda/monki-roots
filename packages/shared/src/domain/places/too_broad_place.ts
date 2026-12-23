import { POLITIES_WITHOUT_A_COUNTRY } from './historic_polities.ts'
import { foldPlaceName } from './place_name_folding.ts'
import { readPlaceParts } from './place_part.ts'
import type { PlacePart } from './place_part.ts'

/** Continents and other parts of the world. */
const PARTS_OF_THE_WORLD: readonly string[] = [
  'Europe|Europa',
  'Western Europe|Europa Occidental|Eastern Europe|Europa Oriental|Central Europe|Europa Central',
  'Africa|África|North Africa|Norte de África|West Africa|África Occidental',
  'Asia|Central Asia|Asia Central',
  'Oceania|Oceanía',
  'America|América|The Americas|Las Américas',
  'North America|América del Norte|Norteamérica',
  'South America|América del Sur|Sudamérica|Suramérica',
  'Central America|América Central|Centroamérica',
  'Latin America|América Latina|Latinoamérica',
  'Caribbean|Caribe|West Indies|Indias Occidentales|Antilles|Antillas',
  'Middle East|Medio Oriente|Oriente Medio|Near East|Oriente Próximo',
  'Scandinavia|Escandinavia',
  'Balkans|Balcanes',
  'British Isles|Islas Británicas',
  'Iberian Peninsula|Península Ibérica|Iberia',
]

const TOO_BROAD: ReadonlySet<string> = new Set(
  [...PARTS_OF_THE_WORLD, ...POLITIES_WITHOUT_A_COUNTRY]
    .flatMap((spellings) => spellings.split('|'))
    .map(foldPlaceName)
)

/**
 * Whether the text ends in something larger than a country of today, or in land
 * that several share: known, but no country can be told from it.
 */
export function isTooBroadPlace(text: string): boolean {
  const last = readPlaceParts(text).parts.at(-1)
  return last !== undefined && isTooBroadPart(last)
}

export function isTooBroadPart({ spellings }: PlacePart): boolean {
  return spellings.some(({ name }) => TOO_BROAD.has(name))
}
