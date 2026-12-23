import type { TreeSummary } from '../tree/tree_summary'
import { catalogText } from '../../../testing/catalog-text'
import { FACTS, KINDS, other, somebody } from '../../../testing/facts-of-each-kind'
import { fictionalFamily, fictionalSnapshot } from '../../../testing/fictional-family'
import { TreeQueryEngine } from '../../core/tree/tree_query_engine'
import { LANGUAGES, type Language } from '../language'
import type { CardCast } from './card_cast'
import { factShareCard } from './fact_share_card'
import { linePeople, lineShareCard } from './line_share_card'
import { numbersShareCard } from './numbers_share_card'
import { cardAlt, cardText, sayCard, type ShareCard } from './share_card'

/** Everybody in the samples is long dead. */
const cast: CardCast = {
  treeName: 'Familia Glimworth',
  viewerIsLiving: false,
  people: new Map([somebody, other].map(({ id, name }) => [id, { as: 'named', name }])),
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
        { es: 'Del árbol de la familia', en: 'From the family tree' }[language]
      )
      expect(said.treeName).toBe('Familia Glimworth')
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
      expect(Object.keys(card).sort()).toEqual(['figure', 'headline', 'lines', 'treeName'])
    }
  })

  it('test_the_copied_text_and_the_alt_text_say_the_whole_card', () => {
    const said = inWords(factShareCard(FACTS.longest_lived_ancestor, cast, 'es')!)
    const sentence =
      'Según las fechas del árbol, ninguno de tus antepasados vivió más que Quimbo Tarnablix: alrededor de 97 años.'

    expect(cardText(said)).toBe(
      `La vida más larga\n${sentence}\nDel árbol de la familia · Familia Glimworth`
    )
    expect(cardAlt(said)).toBe(
      `La vida más larga. ${sentence} Del árbol de la familia · Familia Glimworth.`
    )
    expect(cardText({ ...said, treeName: null })).toMatch(/\nDel árbol de la familia$/)
  })

  const engine = new TreeQueryEngine(fictionalSnapshot(fictionalFamily()))
  const viewerId = 'root'
  const lineOf = (branch: 'fathersFather' | 'fathersMother') => {
    const line = engine.answer({ kind: 'longestLines', viewerId, ranking: 'total', limit: 1 })
      .byGrandparent[branch][0]
    const people = engine.answer({ kind: 'cardCast', viewerId, personIds: linePeople(line) })
    return { line, people }
  }

  it('test_the_longest_line_of_a_grandparent_has_a_card', () => {
    const { line, people } = lineOf('fathersFather')
    const choice = { branch: 'fathersFather', ranking: 'total' } as const
    const said = inWords(lineShareCard(line, choice, people, 'es')!)

    expect(said).toMatchObject({
      headline: 'El hilo más largo',
      figure: '1100',
      lines: [
        'Por Íñigo Glimworth, tu abuelo paterno, tu línea más larga llega hasta 1100: 5 generaciones.',
        'Termina en Zorvan Tarnablix, un nombre que ya es leyenda.',
      ],
    })
    const documented = { ...choice, ranking: 'documented' } as const
    expect(inWords(lineShareCard(line, documented, people, 'en')!, 'en').lines[0]).toBe(
      'Through Íñigo Glimworth, your father’s father, your longest line, legend left out, goes back to 1100: 5 generations.'
    )
  })

  it('test_a_line_without_a_year_counts_its_generations', () => {
    const { line, people } = lineOf('fathersFather')
    const persons = line.persons.map((person) => ({ ...person, year: null }))
    const choice = { branch: 'fathersFather', ranking: 'total' } as const
    const said = inWords(lineShareCard({ ...line, persons }, choice, people, 'es')!)

    expect(said.figure).toBe('5')
    expect(said.lines[0]).toMatch(/tu línea más larga tiene 5 generaciones\.$/)
  })

  it('test_an_estimated_year_is_said_as_one', () => {
    const { line, people } = lineOf('fathersFather')
    const year = { year: -50, isEstimate: true }
    const persons = line.persons.map((person) => ({ ...person, year }))
    const choice = { branch: 'fathersFather', ranking: 'total' } as const
    const said = inWords(lineShareCard({ ...line, persons }, choice, people, 'es')!)

    expect(said.figure).toBe('c.\u00a050\u00a0a.\u00a0C.')
    expect(said.lines[0]).toContain('llega hasta alrededor de 50\u00a0a.\u00a0C.:')
  })

  it('test_a_living_grandparent_and_a_living_end_are_not_named_nor_dated', () => {
    const tree = fictionalFamily()
    for (const person of tree.persons) if (person.id !== 'myth') person.living = true
    const alive = new TreeQueryEngine(fictionalSnapshot(tree))
    const { byGrandparent } = alive.answer({
      ...{ kind: 'longestLines', viewerId, ranking: 'total', limit: 1 },
    })
    const [line] = byGrandparent.fathersMother
    const people = alive.answer({ kind: 'cardCast', viewerId, personIds: linePeople(line) })
    const choice = { branch: 'fathersMother', ranking: 'total' } as const
    const card = lineShareCard(line, choice, people, 'es')!

    expect(inWords(card)).toMatchObject({
      figure: '2',
      lines: ['Por tu abuela paterna, tu línea más larga tiene 2 generaciones.'],
    })
    expect(JSON.stringify(card)).not.toMatch(/Brisella|Skrindle|1922/)
  })

  it('test_the_tree_in_numbers_has_a_card', () => {
    const summary = engine.answer({ kind: 'summary', viewerId })
    const said = inWords(numbersShareCard(summary, cast, 'es')!)

    expect(said.headline).toBe('Tu árbol en números')
    expect(said.lines[0]).toBe(`${said.figure} antepasados conocidos, en 5 generaciones.`)
    expect(said.lines[1]).toMatch(/ · \d+ apellidos · año más antiguo: 1100$/)

    const nobody: TreeSummary = { ...summary, stats: { ...summary.stats, distinctAncestors: 0 } }
    expect(numbersShareCard(nobody, cast, 'es')).toBeNull()
    const alive = { ...summary, earliest: { ...summary.earliest!, living: true } }
    expect(cardText(inWords(numbersShareCard(alive, cast, 'es')!))).not.toContain('1100')
  })
})
