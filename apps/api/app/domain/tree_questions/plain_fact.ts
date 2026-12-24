import type { FeedFact } from '@monkiroots/shared'
import { countText } from '#domain/tree_questions/count_text'

export type PlainValue =
  string | number | boolean | null | PlainValue[] | { [key: string]: PlainValue }

/** A fact as JSON can carry it, and the ids of the persons it names. */
export function plainFact(fact: FeedFact): {
  details: Record<string, PlainValue>
  personIds: string[]
} {
  const personIds = new Set<string>()
  const plain = (value: unknown): PlainValue => {
    if (typeof value === 'bigint') return countText(value)
    if (Array.isArray(value)) return value.map(plain)
    if (typeof value === 'object' && value !== null) {
      // Whoever has an id and a name is a person: `FactPerson`.
      if ('id' in value && 'name' in value) personIds.add(String(value.id))
      return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, plain(item)]))
    }
    return (value ?? null) as PlainValue
  }
  const details = Object.fromEntries(Object.entries(fact).filter(([key]) => key !== 'kind'))
  return {
    details: plain(details) as Record<string, PlainValue>,
    personIds: [...personIds],
  }
}
