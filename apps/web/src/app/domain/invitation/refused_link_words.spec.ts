import { catalogText } from '../../../testing/catalog-text'
import { LANGUAGES } from '../language'
import type { Refusal } from '../visitor/refusal'
import { refusedLinkWords } from './refused_link_words'

const text = (refusal: Refusal, isKeeper = true) =>
  catalogText(refusedLinkWords(refusal, isKeeper, 'es').phrase, 'es')
const wait = (retryAfterSeconds: number): Refusal => ({ kind: 'tooMany', retryAfterSeconds })

describe('the words for a link that was not made', () => {
  it('test_each_reason_says_what_to_do_next', () => {
    expect(text({ kind: 'offline' })).toBe('No hay conexión. Conéctate y vuelve a intentar.')
    expect(text({ kind: 'full' })).toBe(
      'Ya hay demasiados enlaces abiertos. Retira uno que ya no uses, desde el aparato donde lo hiciste, y vuelve a intentar.'
    )
    expect(text({ kind: 'full' }, false)).toBe(
      'La familia ya tiene muchos enlaces abiertos. Si hiciste uno que ya no usas, retíralo. Si no, pide a quien te invitó que mande el suyo.'
    )
    expect(text({ kind: 'failed' })).toBe(
      'No pudimos preparar el enlace. Vuelve a intentar en un momento.'
    )
  })

  it.each([
    [1, 'en 1 segundo.'],
    [600, 'en 10 minutos.'],
    [7200, 'en 120 minutos.'],
    [7201, 'en 3 horas.'],
    [86_400, 'en 24 horas.'],
  ])('test_a_limit_with_a_wait_of_%s_seconds_says_%s', (seconds, end) => {
    expect(text(wait(seconds))).toBe(
      `Se hicieron muchos enlaces seguidos. Los que ya mandaste siguen sirviendo. Podrás hacer otro ${end}`
    )
  })

  it('test_only_what_can_be_tried_now_offers_another_try', () => {
    const next = (refusal: Refusal) => refusedLinkWords(refusal, false, 'es').next

    expect(next({ kind: 'offline' })).toBe('again')
    expect(next({ kind: 'failed' })).toBe('again')
    expect(next({ kind: 'full' })).toBe('list')
    expect(next(wait(60))).toBeNull()
  })

  it('test_nobody_is_told_that_they_are_not_the_keeper', () => {
    for (const language of LANGUAGES) {
      for (const refusal of [{ kind: 'full' }, wait(90_000), { kind: 'keeperOnly' }] as Refusal[]) {
        const said = catalogText(refusedLinkWords(refusal, false, language).phrase, language)
        expect(said).not.toMatch(/cuida|solo quien|only whoever|keeps/i)
      }
    }
  })
})
