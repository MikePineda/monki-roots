import type { CountryCount } from '@monkiroots/shared'
import { countryClass } from '../origins/country_class'
import { nineInTenBirths } from '../origins/first_view'
import { bornIn, isGuess } from '../origins/origin_counts'
import type { WorldMap } from '../origins/world_map'
import type { CardShade } from './card_drawing'
import type { CardText, ShareCard } from './share_card'

/**
 * The headline of the map, for all the centuries or for one: countries and counts,
 * nobody's name. Without the shapes of the countries their number is in the place of the map.
 */
export function originsShareCard({
  countries,
  sentence,
  map,
}: {
  countries: CardText
  sentence: CardText
  map?: { world: WorldMap; origins: readonly CountryCount[] }
}): ShareCard {
  const headline = { key: 'map.title', params: {} }
  if (map === undefined) return { headline, figure: countries, lines: [[sentence]] }
  const shades = map.origins.map((origin): CardShade => ({
    code: origin.countryCode,
    // Whoever is in the list has somebody.
    tone: isGuess(origin) ? 'guess' : `class-${countryClass(bornIn(origin)) ?? 1}`,
  }))
  return {
    ...{ headline, figure: countries },
    drawing: { kind: 'map', world: map.world, shades, frame: nineInTenBirths(map.origins) },
    lines: [[sentence], [{ key: 'card.mapInk', params: {} }]],
  }
}
