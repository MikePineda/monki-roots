import type { GrandparentBranch, TreeFact } from '@monkiroots/shared'
import en from '../../../../public/i18n/en.json'
import es from '../../../../public/i18n/es.json'
import { LANGUAGES, type Language } from '../language'
import { factPhrase } from './fact_phrase'

const person = { id: 'x', name: 'Zorvan Tarnablix' }
const BRANCHES: GrandparentBranch[] = [
  'fathersFather',
  'fathersMother',
  'mothersFather',
  'mothersMother',
]
const deepest = (branch: GrandparentBranch, grandparent: typeof person | null): TreeFact => ({
  kind: 'deepest_line_by_grandparent',
  branch,
  grandparent,
  grandparentGender: 'unknown',
  generations: 22,
})
const paths = (count: number, pathCount: bigint): TreeFact => ({
  kind: 'ancestors_reached_by_several_paths',
  count,
  person,
  pathCount,
})
const FACTS: TreeFact[] = [
  { kind: 'oldest_ancestor', person, year: { year: -50, isEstimate: false } },
  { kind: 'longest_lived_ancestor', person, age: 1 },
  { kind: 'longest_lived_ancestor', person, age: 91 },
  { kind: 'most_repeated_given_name', givenName: 'Zorvan', count: 1284 },
  ...[paths(1, 2n), paths(3, 2n), paths(1, 2n ** 80n), paths(3, 2n ** 80n)],
  ...BRANCHES.flatMap((branch) => [deepest(branch, person), deepest(branch, null)]),
]

/** The text as a person reads it. */
function read(fact: TreeFact, language: Language): string {
  const { key, params } = factPhrase(fact, language)
  const text = key
    .split('.')
    .reduce<unknown>((at, part) => (at as Record<string, unknown>)?.[part], { es, en }[language])
  expect(text, `${language}: ${key}`).toBeTypeOf('string')
  return (text as string).replace(/\{\{\s*(\w+)\s*\}\}/g, (_, name: string) => {
    expect(params[name], `${key}: ${name}`).toBeDefined()
    return params[name]
  })
}

describe('factPhrase', () => {
  it('test_the_deepest_line_names_the_grandparent_by_their_gender', () => {
    const fact = { ...deepest('mothersFather', null), grandparentGender: 'female' } as TreeFact
    expect(factPhrase(fact, 'es').key).toBe('fact.deepestLine.unnamed.mothersMother')
  })

  it('test_every_fact_has_a_whole_sentence_in_both_languages', () => {
    for (const language of LANGUAGES) {
      for (const fact of FACTS) expect(read(fact, language)).toMatch(/^[^{}]+[^.]\.$/)
    }
  })

  it('test_a_record_without_sources_says_so_on_the_cover', () => {
    const fact = (documented?: boolean): TreeFact => ({
      ...{ kind: 'longest_lived_ancestor', person, age: 91, documented },
    })

    expect(read(fact(false), 'es')).toMatch(/^Según un registro sin fuentes, .*Zorvan Tarnablix/)
    expect(read(fact(false), 'en')).toMatch(/^According to an entry without sources, .*Zorvan/)
    expect(read(fact(true), 'es')).not.toContain('sin fuentes')
    expect(read(fact(), 'es')).not.toContain('sin fuentes')
  })

  it('test_a_fact_says_its_numbers_for_the_language', () => {
    expect(read(FACTS[0], 'es')).toContain('50\u00a0a.\u00a0C., ')
    expect(read(FACTS[0], 'en')).toContain('50\u00a0BCE')
    expect(read(FACTS[3], 'es')).toContain('1,284')
    expect(read(paths(3, 2n ** 80n), 'en')).toContain('more than a million')
    expect(read(deepest('mothersMother', null), 'es')).not.toContain('Zorvan')
  })
})
