import type { InvitationView } from '@monkiroots/shared'
import type { Language } from '../language'
import { LOCALES, numberText } from '../number_text'
import type { NestedPhrase } from '../phrase'
import { pluralKey } from '../plural_key'
import { dayText, isSameDay } from './day_text'

/** What a list of links says of one of them, as phrases of the catalogs. */
export interface LinkWords {
  /** When it was made: a link has no other name. */
  name: NestedPhrase
  /** How many came in by it. */
  entered: NestedPhrase
  /** Until when it works, or why it does not any more. */
  until: NestedPhrase
}

const DAY_MS = 24 * 60 * 60 * 1000

/**
 * The words of a link among `all` of its list. Two links of one day also say their hour, so
 * that nobody withdraws the wrong one.
 */
export function linkWords(
  link: InvitationView,
  all: readonly InvitationView[],
  now: Date,
  language: Language
): LinkWords {
  const made = new Date(link.createdAt)
  const isAlone = all.filter(({ createdAt }) => isSameDay(new Date(createdAt), made)).length < 2
  const day = isSameDay(made, now) ? 'today' : 'day'
  return {
    name: {
      key: `inviting.link.${day}${isAlone ? '' : 'AndTime'}`,
      params: {
        ...(day === 'day' && { date: dayText(made, now, language) }),
        ...(!isAlone && { time: timeText(made, language) }),
      },
    },
    entered: enteredPhrase(link, language),
    until: untilPhrase(link, now, language),
  }
}

/** "Han entrado 6 de 50" while others may still come in, "Entraron 12" after that. */
export function enteredPhrase(link: InvitationView, language: Language): NestedPhrase {
  const { usedCount, maxUses, state } = link
  const key = `inviting.link.${state === 'open' ? 'entering' : 'entered'}`
  if (usedCount === 0) return { key: `${key}.none`, params: {} }
  return {
    key: pluralKey(key, usedCount, language),
    params: {
      count: numberText(usedCount, language),
      ...(state === 'open' && { max: numberText(maxUses, language) }),
    },
  }
}

function untilPhrase(link: InvitationView, now: Date, language: Language): NestedPhrase {
  if (link.state === 'used_up') return { key: 'inviting.link.until.usedUp', params: {} }
  const day = link.state === 'withdrawn' ? link.withdrawnAt : link.expiresAt
  const date = dayText(new Date(day ?? link.expiresAt), now, language)
  return { key: `inviting.link.until.${link.state}`, params: { date } }
}

/** "Vale 30 días: hasta el 28 de enero." of a link made today; of an older one, the day alone. */
export function lastsPhrase(link: InvitationView, now: Date, language: Language): NestedPhrase {
  const [made, expires] = [new Date(link.createdAt), new Date(link.expiresAt)]
  const date = dayText(expires, now, language)
  if (!isSameDay(made, now)) return { key: 'inviting.sheet.until', params: { date } }
  const days = Math.round((expires.getTime() - made.getTime()) / DAY_MS)
  return { key: 'inviting.sheet.lasts', params: { date, days: numberText(days, language) } }
}

/**
 * Who loses the tree when a link is withdrawn: whoever came in by it, and by any link they
 * made. The number is of entries: a relative with two devices is two of them.
 */
export function withdrawingPhrase(link: InvitationView, language: Language): NestedPhrase {
  const { usedCount } = link
  if (usedCount === 0) return { key: 'inviting.withdraw.text.none', params: {} }
  return {
    key: pluralKey('inviting.withdraw.text', usedCount, language),
    params: { count: numberText(usedCount, language) },
  }
}

/**
 * Whether the list offers to withdraw it. One that is full or whose day came lets nobody else
 * in, and still keeps the tree open for whoever came in by it; one that expired with nobody
 * inside has nothing left to take away.
 */
export function canBeWithdrawn({ state, usedCount }: InvitationView): boolean {
  return state === 'open' || state === 'used_up' || (state === 'expired' && usedCount > 0)
}

function timeText(moment: Date, language: Language): string {
  return new Intl.DateTimeFormat(LOCALES[language], {
    ...{ hour: 'numeric', minute: '2-digit' },
    ...(language === 'es' && { hourCycle: 'h23' }),
  }).format(moment)
}
