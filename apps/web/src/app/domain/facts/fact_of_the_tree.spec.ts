import { catalogText } from '../../../testing/catalog-text'
import { FACTS, KINDS } from '../../../testing/facts-of-each-kind'
import { LANGUAGES } from '../language'
import { factCards } from './fact_card'
import { factOfTheTree } from './fact_of_the_tree'
import en from '../../../../public/i18n/en.json'
import es from '../../../../public/i18n/es.json'

/** A word that speaks to whoever reads. */
const TO_THE_READER = /(?<!\p{L})(?:tú|tus?|ti|te|contigo|llegas|naciste|you|your|yours)(?!\p{L})/iu

/** Every text under a key, with its address. */
const texts = (node: object, path = ''): [string, string][] =>
  Object.entries(node).flatMap(([key, value]: [string, string | object]) =>
    typeof value === 'string'
      ? [[path + key, value] as [string, string]]
      : texts(value, `${path}${key}.`)
  )

describe('factOfTheTree', () => {
  it.each(KINDS)('test_a_fact_is_told_of_the_tree_without_speaking_to_the_reader: %s', (kind) => {
    for (const language of LANGUAGES) {
      const [card] = factCards([FACTS[kind]], 'glim', language)
      const told = factOfTheTree(card)
      const words = [
        catalogText({ key: told.title, params: {} }, language),
        catalogText(told.sentence, language),
        catalogText(told.destination.label, language),
      ]

      for (const text of words) {
        expect(text).not.toMatch(TO_THE_READER)
        expect(text).not.toMatch(/[{}]|undefined/)
      }
      expect(words[1]).toMatch(/\.$/)
      // The same fact with the same numbers, on the same page behind it.
      expect({ ...told, title: '', sentence: '', destination: '' }).toEqual({
        ...{ ...card, title: '', sentence: '', destination: '' },
      })
      expect(told.destination.path).toBe(card.destination.path)
    }
  })

  it('test_every_sentence_of_a_fact_has_its_twin_of_the_tree', () => {
    for (const catalog of [es, en]) {
      const twins = new Map(texts(catalog.ofTree))
      const speaking = texts({ fact: catalog.fact, facts: catalog.facts }).filter(([, text]) =>
        TO_THE_READER.test(text)
      )

      expect(speaking.length).toBeGreaterThan(20)
      expect(speaking.map(([key]) => key).filter((key) => !twins.has(key))).toEqual([])
      expect([...twins].filter(([, text]) => TO_THE_READER.test(text))).toEqual([])
    }
  })
})
