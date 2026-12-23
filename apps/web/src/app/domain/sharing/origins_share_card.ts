import type { CardCast } from './card_cast'
import type { ShareCard } from './share_card'

/** The headline of the map, for all the centuries or for one: countries and counts, nobody's name. */
export function originsShareCard(
  { countries, sentence }: { countries: string; sentence: string },
  cast: CardCast
): ShareCard {
  return {
    headline: { key: 'map.title', params: {} },
    figure: countries,
    lines: [[sentence]],
    treeName: cast.treeName,
  }
}
