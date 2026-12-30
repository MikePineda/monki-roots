import type { GrandparentBranch, LineRanking } from '@monkiroots/shared'
import { catalogText } from '../../../testing/catalog-text'
import { FACTS, KINDS, other, somebody } from '../../../testing/facts-of-each-kind'
import { fictionalFamily, fictionalSnapshot } from '../../../testing/fictional-family'
import { TreeQueryEngine } from '../../core/tree/tree_query_engine'
import { LANGUAGES, type Language } from '../language'
import type { CardCast } from './card_cast'
import { factShareCard } from './fact_share_card'
import { lineShareCard } from './line_share_card'
import { numbersShareCard } from './numbers_share_card'
import { cardAlt, cardText, sayCard, type ShareCard } from './share_card'

/** Everybody in the samples is long dead. */
const cast: CardCast = {
  viewerIsLiving: false,
  names: new Map([somebody, other].map(({ id, name }) => [id, name])),
}
const inWords = (card: ShareCard, language: Language = 'es') =>
  sayCard(card, (text) => catalogText(text, language))

describe('share cards', () => {
  it.each(KINDS)('test_every_fact_kind_has_a_card: %s', (kind) => {
    for (const language of LANGUAGES) {
      const card = factShareCard(FACTS[kind], cast, language)
      expect(card).not.toBeNull()
      const said = inWords(card!, language)
      expect(said.headline).not.toBe('')
      expect(said.lines.length).toBeGreaterThan(0)
      expect(said.lines.length).toBeLessThanOrEqual(2)
      expect(said.lines[0]).toMatch(/\.$/)
      expect(said.origin).toBe(
        { es: 'Del árbol de mi familia', en: 'From my family tree' }[language]
      )
    }
  })

  it('test_a_record_without_sources_says_so_on_the_card', () => {
    for (const kind of ['longest_lived_ancestor', 'youngest_parent', 'oldest_parent'] as const) {
      const card = factShareCard({ ...FACTS[kind], documented: false }, cast, 'es')

      expect(cardText(inWords(card!))).toContain('Según un registro sin fuentes, ')
    }
  })

  it('test_the_card_has_no_address_of_the_app', () => {
    for (const kind of KINDS) {
      const card = factShareCard(FACTS[kind], cast, 'es')!
      const words = [JSON.stringify(card), cardAlt(inWords(card)), cardText(inWords(card))].join()

      expect(words, kind).not.toMatch(/https?:|www\.|\/t\/|\/persona|\w\.(?:com|org|net|app)\b/)
      expect(Object.keys(card).sort()).toEqual(['figure', 'headline', 'lines'])
    }
  })

  it('test_the_copied_text_and_the_alt_text_say_the_whole_card', () => {
    const said = inWords(factShareCard(FACTS.longest_lived_ancestor, cast, 'es')!)
    const sentence =
      'Según las fechas del árbol, ninguno de mis antepasados vivió más que Quimbo Tarnablix: alrededor de 97 años.'

    expect(cardText(said)).toBe(`La vida más larga\n${sentence}\nDel árbol de mi familia`)
    expect(cardAlt(said)).toBe(`La vida más larga. ${sentence} Del árbol de mi familia.`)
  })

  const engine = new TreeQueryEngine(fictionalSnapshot(fictionalFamily()))
  const viewerId = 'root'
  const lineOf = (choice: { branch: GrandparentBranch; ranking: LineRanking }) =>
    engine.answer({ kind: 'cardLine', viewerId, ...choice })!
  const LONGEST = { branch: 'fathersFather', ranking: 'total' } as const

  it('test_the_longest_line_of_a_grandparent_has_a_card', () => {
    const said = inWords(lineShareCard(lineOf(LONGEST), LONGEST, 'es'))

    expect(said).toMatchObject({
      headline: 'El hilo más largo',
      figure: '1100',
      lines: [
        'Por mi abuelo paterno, mi línea más larga llega hasta 1100: 5 generaciones.',
        'Termina en Zorvan Tarnablix, un nombre que ya es leyenda.',
      ],
    })
    const documented = { ...LONGEST, ranking: 'documented' } as const
    expect(inWords(lineShareCard(lineOf(LONGEST), documented, 'en'), 'en').lines[0]).toBe(
      'Through my father’s father, my longest line, legend left out, goes back to 1100: 5 generations.'
    )
  })

  it('test_a_line_without_a_year_counts_its_generations', () => {
    const line = { ...lineOf(LONGEST), endYear: null }
    const said = inWords(lineShareCard(line, LONGEST, 'es'))

    expect(said.figure).toBe('5')
    expect(said.lines[0]).toMatch(/mi línea más larga tiene 5 generaciones\.$/)
  })

  it('test_an_estimated_year_is_said_as_one', () => {
    const line = { ...lineOf(LONGEST), endYear: { year: -50, isEstimate: true } }
    const said = inWords(lineShareCard(line, LONGEST, 'es'))

    expect(said.figure).toBe('c.\u00a050\u00a0a.\u00a0C.')
    expect(said.lines[0]).toContain('llega hasta alrededor de 50\u00a0a.\u00a0C.:')
  })

  it('test_a_line_is_told_by_the_gender_of_the_grandparent', () => {
    const spoken = (grandparentGender: 'male' | 'female') =>
      inWords(lineShareCard({ ...lineOf(LONGEST), grandparentGender }, LONGEST, 'es')).lines.join()
    expect(spoken('female')).toMatch(/mi abuela (paterna|materna)/)
    expect(spoken('male')).toMatch(/mi abuelo (paterno|materno)/)
  })

  it('test_a_line_reads_the_same_whether_the_grandparent_is_alive', () => {
    const tree = fictionalFamily()
    tree.persons.find(({ id }) => id === 'grandpa')!.living = true
    const alive = new TreeQueryEngine(fictionalSnapshot(tree))
    const line = alive.answer({ kind: 'cardLine', viewerId, ...LONGEST })!
    const card = lineShareCard(line, LONGEST, 'es')
    expect(card).toEqual(lineShareCard(lineOf(LONGEST), LONGEST, 'es'))

    expect(inWords(card).lines[0]).toBe(
      'Por mi abuelo paterno, mi línea más larga llega hasta 1100: 5 generaciones.'
    )
    expect(JSON.stringify(card)).not.toMatch(/Íñigo|Glimworth|1920|1990/)
  })

  it('test_a_line_with_nothing_to_tell_of_its_end_has_no_card', () => {
    const tree = fictionalFamily()
    tree.persons.find(({ id }) => id === 'grandma')!.living = true
    const alive = new TreeQueryEngine(fictionalSnapshot(tree))
    const choice = { branch: 'fathersMother', ranking: 'total' } as const

    expect(engine.answer({ kind: 'cardLine', viewerId, ...choice })).not.toBeNull()
    expect(alive.answer({ kind: 'cardLine', viewerId, ...choice })).toBeNull()

    // The same for somebody dead without a name or a year.
    Object.assign(
      tree.persons.find(({ id }) => id === 'grandma')!,
      {
        ...{ living: false, displayName: '', givenName: '', surname: '', birth: null, death: null },
      }
    )
    const unrecorded = new TreeQueryEngine(fictionalSnapshot(tree))
    expect(unrecorded.answer({ kind: 'cardLine', viewerId, ...choice })).toBeNull()
  })

  it('test_the_tree_in_numbers_has_a_card', () => {
    const numbers = engine.answer({ kind: 'cardNumbers', viewerId })
    const said = inWords(numbersShareCard(numbers, 'es')!)

    expect(said.headline).toBe('Mi árbol en números')
    expect(said.lines[0]).toBe(`${said.figure} antepasados conocidos, en 5 generaciones.`)
    expect(said.lines[1]).toMatch(/ · \d+ apellidos · año más antiguo: 1100$/)

    expect(numbersShareCard(null, 'es')).toBeNull()
    // A count with nothing told by the dead.
    const alone = { ...numbers!, countries: 0, surnames: 0, oldestYear: null }
    expect(numbersShareCard(alone, 'es')).toBeNull()
  })
})
