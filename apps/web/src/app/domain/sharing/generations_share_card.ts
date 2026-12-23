import type { Language } from '../language'
import type { KnownGeneration } from '../line_ends/known_generations'
import { numberText } from '../number_text'
import type { NestedPhrase } from '../phrase'
import type { ShareCard } from './share_card'

/** Rows on a card. */
const MOST_ROWS = 10

/** How much of each generation is known, and in words the one where most are. */
export function generationsShareCard(
  generations: readonly KnownGeneration[],
  language: Language
): ShareCard | null {
  const [first, ...others] = generations
  if (first === undefined) return null
  const largest = others.reduce((most, one) => (one.known > most.known ? one : most), first)
  // The last ones, where the lines end; the largest is always seen.
  const start = Math.min(Math.max(0, generations.length - MOST_ROWS), generations.indexOf(largest))
  const params = ({ generation, known, expected }: KnownGeneration): NestedPhrase['params'] => ({
    known: numberText(known, language),
    expected: numberText(expected, language),
    name: { key: `lineEnds.generations.name.${generation}`, params: {} },
  })
  return {
    headline: { key: 'card.generations.heading', params: {} },
    figure: null,
    drawing: {
      kind: 'generations',
      rows: generations.slice(start, start + MOST_ROWS).map((one) => ({
        label: { key: `lineEnds.generations.name.${one.generation}`, params: {} },
        count: { key: 'card.generations.count', params: params(one) },
        share: one.known / one.expected,
        isChosen: one === largest,
      })),
    },
    lines: [[{ key: 'card.generations.finding', params: params(largest) }]],
  }
}
