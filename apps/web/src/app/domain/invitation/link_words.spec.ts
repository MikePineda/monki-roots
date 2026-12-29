import type { InvitationView } from '@monkiroots/shared'
import { catalogText } from '../../../testing/catalog-text'
import type { Language } from '../language'
import { canBeWithdrawn, lastsPhrase, linkWords, withdrawingPhrase } from './link_words'

const NOW = new Date(2026, 11, 29, 18, 0)
const at = (month: number, day: number, hour = 10, minute = 5, year = 2026) =>
  new Date(year, month - 1, day, hour, minute).toISOString()
const link = (rest: Partial<InvitationView> = {}): InvitationView => ({
  ...{ id: 1, createdAt: at(12, 24), expiresAt: at(1, 23, 10, 5, 2027), usedCount: 6 },
  ...{ maxUses: 50, lastUsedAt: null, withdrawnAt: null, state: 'open' as const, ...rest },
})
const said = (one: InvitationView, all = [one], language: Language = 'es') => {
  const { name, entered, until } = linkWords(one, all, NOW, language)
  return [name, entered, until].map((phrase) => catalogText(phrase, language))
}

describe('the words of a link', () => {
  it('test_a_link_is_named_by_its_day_and_says_who_came_in_and_until_when', () => {
    expect(said(link())).toEqual([
      ...['Enlace del 24 de diciembre', 'Han entrado 6 de 50', 'Vale hasta el 23 de enero'],
    ])
    expect(said(link(), [link()], 'en')).toEqual([
      ...['Link from December 24', '6 of 50 have come in', 'Works until January 23'],
    ])
  })

  it('test_a_link_of_today_that_nobody_used', () => {
    expect(said(link({ createdAt: at(12, 29), usedCount: 0 })).slice(0, 2)).toEqual([
      ...['Enlace de hoy', 'Nadie ha entrado'],
    ])
    expect(said(link({ usedCount: 1 }))[1]).toBe('Ha entrado 1 de 50')
  })

  it('test_two_links_of_one_day_are_told_apart_by_their_hour', () => {
    const [first, second] = [link(), link({ id: 2, createdAt: at(12, 24, 16, 40) })]
    const all = [first, second, link({ id: 3, createdAt: at(12, 20) })]

    expect(all.map((one) => said(one, all)[0])).toEqual([
      'Enlace del 24 de diciembre, 10:05',
      'Enlace del 24 de diciembre, 16:40',
      'Enlace del 20 de diciembre',
    ])
    const today = [1, 2].map((id) => link({ id, createdAt: at(12, 29, 8 + id) }))
    expect(said(today[0], today)[0]).toBe('Enlace de hoy, 09:05')
  })

  it('test_a_link_that_ended_says_why_in_words', () => {
    expect(said(link({ state: 'expired', usedCount: 12, expiresAt: at(12, 2) }))).toEqual([
      ...['Enlace del 24 de diciembre', 'Entraron 12', 'Venció el 2 de diciembre'],
    ])
    expect(said(link({ state: 'withdrawn', usedCount: 0, withdrawnAt: at(12, 26) }))).toEqual([
      ...['Enlace del 24 de diciembre', 'No entró nadie', 'Se retiró el 26 de diciembre'],
    ])
    expect(said(link({ state: 'used_up', usedCount: 50 })).slice(1)).toEqual([
      ...['Entraron 50', 'Ya se llenó y no entra nadie más'],
    ])
  })

  it('test_a_day_of_long_ago_says_its_year', () => {
    expect(said(link({ createdAt: at(1, 5, 10, 5, 2026) }))[0]).toBe(
      'Enlace del 5 de enero de 2026'
    )
  })

  it('test_a_link_made_today_says_how_long_it_lasts_and_an_older_one_says_its_last_day', () => {
    const lasts = (one: InvitationView) => catalogText(lastsPhrase(one, NOW, 'es'), 'es')

    expect(lasts(link({ createdAt: at(12, 29), expiresAt: at(1, 28, 10, 5, 2027) }))).toBe(
      'Vale 30 días: hasta el 28 de enero.'
    )
    expect(lasts(link())).toBe('Vale hasta el 23 de enero.')
  })

  it('test_withdrawing_counts_entries_and_says_who_loses_the_tree_and_that_their_links_stop_too', () => {
    const text = (usedCount: number) =>
      catalogText(withdrawingPhrase(link({ usedCount }), 'es'), 'es')

    expect(text(0)).toBe('Nadie ha entrado con él. Quien lo tenga ya no podrá usarlo.')
    expect(text(1)).toBe(
      'Con él se ha entrado 1 vez. Quien entró con él deja de ver el árbol. También dejan de servir los enlaces que hizo, y quien entró con ellos deja de verlo.'
    )
    expect(text(6)).toBe(
      'Con él se ha entrado 6 veces. Quien entró con él deja de ver el árbol. También dejan de servir los enlaces que hizo, y quien entró con ellos deja de verlo.'
    )
  })

  it('test_a_link_is_withdrawn_while_it_lets_somebody_in_or_keeps_somebody_inside', () => {
    const states = ['open', 'used_up', 'expired', 'withdrawn'] as const
    const offered = (usedCount: number) =>
      states.filter((state) => canBeWithdrawn(link({ state, usedCount })))

    expect(offered(0)).toEqual(['open', 'used_up'])
    // Whoever came in by one that expired is still inside.
    expect(offered(1)).toEqual(['open', 'used_up', 'expired'])
  })
})
