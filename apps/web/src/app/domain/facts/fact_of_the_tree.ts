import type { NestedPhrase } from '../phrase'
import type { FactCard } from './fact_card'

/** The titles and the links that say "your" or "you". The others are the same for everybody. */
const ADDRESSED: ReadonlySet<string> = new Set([
  'facts.sameDay.title',
  'facts.countries.title',
  'facts.see.fan',
])

/** The text that says the same of the tree and of nobody who reads it. */
export const ofTheTree = (key: string): string => `ofTree.${key}`

/**
 * The sentence of a fact for whoever has not said who they are: "ancestors of this tree",
 * where somebody who has reads "your ancestors". Every sentence has this twin.
 */
export function sentenceOfTheTree({ key, params }: NestedPhrase): NestedPhrase {
  return { key: ofTheTree(key), params }
}

/** A whole card of the feed in that voice. */
export function factOfTheTree(card: FactCard): FactCard {
  const { title, sentence, destination } = card
  const said = (key: string) => (ADDRESSED.has(key) ? ofTheTree(key) : key)
  return {
    ...card,
    title: said(title),
    sentence: sentenceOfTheTree(sentence),
    destination: {
      ...destination,
      label: { ...destination.label, key: said(destination.label.key) },
    },
  }
}
