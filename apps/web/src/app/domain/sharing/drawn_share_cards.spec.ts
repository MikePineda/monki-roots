import { catalogText } from '../../../testing/catalog-text'
import type { Language } from '../language'
import { ancestorShareCard } from './ancestor_share_card'
import type { CardAncestor } from './card_ancestor'
import { fanShareCard } from './fan_share_card'
import { generationsShareCard } from './generations_share_card'
import { originsShareCard } from './origins_share_card'
import { cardAlt, cardText, sayCard, type ShareCard } from './share_card'
import { isShareFormat } from './share_format'
import { coverAddress, shareMessage } from './share_message'
import { skyShareCard } from './sky_share_card'
import { surnameShareCard } from './surname_share_card'
import { surnamesShareCard } from './surnames_share_card'
import { timelineShareCard } from './timeline_share_card'

const said = (card: ShareCard, language: Language = 'es') =>
  sayCard(card, (text) => catalogText(text, language))

describe('cards with a drawing', () => {
  it('test_the_fan_card_says_how_many_places_are_filled', () => {
    const card = said(fanShareCard({ generations: 7, known: [4, 5, 6] }, 'es'))

    // The living count too, so it says nothing about who is not counted.
    expect(card.lines).toEqual(['Conozco a 3 de mis 254 antepasados en 7 generaciones.'])
    expect(card.drawing).toEqual({ kind: 'fan', generations: 7, known: [4, 5, 6] })
  })

  it('test_the_card_of_the_sky_counts_stars_and_names_nobody', () => {
    const stars = {
      ...{ x: Int16Array.of(0, -300, 300), y: Int16Array.of(0, 0, 0) },
      ...{ hangsFrom: Int32Array.of(-1, 0, 0), magnitudes: Uint8Array.of(1, 1, 1) },
    }
    const card = said(skyShareCard({ ...stars, ancestors: 1284, generations: 68 }, 'es'))

    expect(card.headline).toBe('Mi cielo')
    expect(card.lines).toEqual([
      'Mi cielo tiene 1,284 estrellas: un antepasado conocido en cada una, en 68 generaciones.',
    ])
    expect(card.drawing).toEqual({ kind: 'sky', ...stars })
    const alone = said(skyShareCard({ ...stars, ancestors: 1, generations: 1 }, 'en'), 'en')
    expect(alone.lines).toEqual(['My sky has 1 star: one known ancestor, in 1 generation.'])
  })

  it('test_the_generations_card_tells_the_one_where_most_are_known', () => {
    const rows = [
      { generation: 3, known: 8, expected: 8 },
      { generation: 8, known: 81, expected: 256 },
      { generation: 9, known: 60, expected: 512 },
    ]
    const card = said(generationsShareCard(rows, 'es')!)

    expect(card.lines).toEqual(['Conozco a 81 de mis 256 séptimos abuelos.'])
    expect(cardAlt(card)).toContain('bisabuelos: 8 de 8.')
    expect(card.drawing).toMatchObject({ rows: [{}, { isChosen: true, count: '81 de 256' }, {}] })
    expect(generationsShareCard([], 'es')).toBeNull()
  })

  it('test_the_timeline_card_marks_the_period_of_its_year', () => {
    const periods = [
      { from: 1751, to: 1800, total: 60 },
      { from: 1801, to: 1850, total: 120 },
    ]
    const answer = { year: 1810, alive: 94, periodYears: 50, periods, hasEstimates: false }
    const card = said(timelineShareCard(answer, 'es'))

    expect(card.lines).toEqual(['En 1810 vivían 94 de mis antepasados.'])
    expect(card.drawing).toEqual({
      kind: 'periods',
      bars: [
        { label: '1751–1800', count: '60', share: 0.5, isChosen: false },
        { label: '1801–1850', count: '120', share: 1, isChosen: true },
      ],
    })
    expect(said(timelineShareCard({ ...answer, hasEstimates: true }, 'es')).lines[1]).toBe(
      'Cuando falta una fecha, la calculo.'
    )
  })

  it('test_a_surname_nobody_can_tell_is_named_and_never_left_blank', () => {
    const card = said(surnamesShareCard({ level: 1, surnames: ['Vexley', null] }, 'es'))

    expect(card.headline).toBe('Mis 2 apellidos')
    expect(cardText(card).split('\n')).toEqual([
      ...['Mis 2 apellidos', 'Vienen de mis 2 papás, en el orden de siempre.'],
      ...['1. Vexley', '2. no aparece aquí', 'Del árbol de mi familia'],
    ])
  })

  it('test_an_open_surname_says_since_when_it_comes_down', () => {
    const born = { year: 1743, isEstimate: false, event: 'birth' as const }
    const answer = {
      ...{ surname: 'Vexley', generations: 7, earliestYear: born },
      ...{ isLastDated: true, hasLegend: false },
    }

    expect(said(surnameShareCard(answer, 'es'))).toMatchObject({
      figure: '1743',
      lines: ['El apellido Vexley me llega desde 1743, por una línea de 7 generaciones.'],
    })
    expect(said(surnameShareCard({ ...answer, earliestYear: null }, 'en')).figure).toBe('7')
    // Of a death alone the surname is older than the year.
    const died = { ...answer, earliestYear: { ...born, event: 'death' as const, isEstimate: true } }
    expect(said(surnameShareCard(died, 'es'))).toMatchObject({
      figure: 'c.\u00a01743',
      lines: [
        'El apellido Vexley me llega al menos desde c.\u00a01743, por una línea de 7 generaciones.',
      ],
    })
    expect(said(surnameShareCard({ ...died, generations: 1 }, 'es')).lines).toEqual([
      'El apellido Vexley está en mi familia al menos desde c.\u00a01743.',
    ])
    expect(said(surnameShareCard({ ...died, isLastDated: false }, 'es')).lines[0]).toContain(
      'El año más antiguo que conozco es c.\u00a01743.'
    )
  })

  it('test_a_legendary_year_of_a_surname_is_called_a_legend', () => {
    const year = { year: 950, isEstimate: false, event: 'birth' as const }
    const answer = {
      ...{ surname: 'Vexley', generations: 30, earliestYear: year },
      ...{ isLastDated: true, hasLegend: true },
    }
    expect(said(surnameShareCard(answer, 'es')).lines).toEqual([
      'El apellido Vexley me llega desde 950, por una línea de 30 generaciones.',
      'El último tramo ya es leyenda.',
    ])
    expect(said(surnameShareCard({ ...answer, generations: 1 }, 'es')).lines).toEqual([
      ...['El apellido Vexley ya estaba en mi familia en 950.', 'Ese año ya es leyenda.'],
    ])
  })

  it('test_an_ancestor_card_keeps_an_estimate_an_estimate', () => {
    const ancestor: CardAncestor = {
      ...{ name: 'Quimbo Vexley', generations: 9, countryCode: 'ES', paths: 3n },
      kinship: { es: '9.º abuelo', en: '9th grandfather' },
      ...{ birth: null, death: null, year: { year: 1650, isEstimate: true }, isLegendary: false },
    }
    const card = said(ancestorShareCard(ancestor, 'es'))

    expect(card.headline).toBe('Mi 9.º abuelo')
    expect(card.lines).toEqual([
      ...['Quimbo Vexley', 'c.\u00a01650 · España'],
      'Desciendo de esta persona por 3 caminos distintos.',
    ])
    const plain = { ...ancestor, year: null, countryCode: null, paths: 1n }
    expect(said(ancestorShareCard(plain, 'es')).lines).toEqual(['Quimbo Vexley'])
  })

  it('test_the_map_card_shades_each_country_and_frames_nine_in_ten_births', () => {
    const world = { width: 8, height: 4, outline: '', graticule: '', land: '', countries: [] }
    const origins = [
      { countryCode: 'MX', certain: 950, approximate: 0 },
      { countryCode: 'ES', certain: 12, approximate: 3 },
      { countryCode: 'FR', certain: 0, approximate: 2 },
    ]
    const about = { countries: '2 países', sentence: 'Tres países.' }

    expect(said(originsShareCard({ ...about, map: { world, origins } })).drawing).toMatchObject({
      frame: ['MX'],
      shades: [
        { code: 'MX', tone: 'class-3' },
        { code: 'ES', tone: 'class-2' },
        { code: 'FR', tone: 'guess' },
      ],
    })
    // Without the file of the world there is still something to send.
    expect(said(originsShareCard(about)).figure).toBe('2 países')
  })
})

describe('the message beside a card', () => {
  it('test_the_link_of_a_message_is_the_cover_and_nothing_else', () => {
    const address = coverAddress('https://tree.example.com', 'glim worth?x#y')

    expect(address).toBe('https://tree.example.com/t/glim%20worth%3Fx%23y')
    expect(shareMessage('Mira.', address)).toBe(`Mira.\n${address}`)
    expect(shareMessage('Mira.', null)).toBe('Mira.')
  })

  it('test_a_format_nobody_knows_is_not_one', () => {
    expect(['post', 'story', 'wide', null, 'toString'].filter(isShareFormat)).toEqual([
      ...['post', 'story'],
    ])
  })
})
