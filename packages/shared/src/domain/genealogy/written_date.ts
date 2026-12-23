import { LAST_CALENDAR_YEAR } from './calendar_year.ts'
import type { DatePoint } from './gedcomx_date.ts'

const ENGLISH_MONTHS = [
  ...['January', 'February', 'March', 'April', 'May', 'June', 'July'],
  ...['August', 'September', 'October', 'November', 'December'],
]
const SPANISH_MONTHS = [
  ...['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio'],
  ...['agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'],
]

interface DateForm {
  /** Whether the form says the year alone, the month too, or the whole date. */
  needs: 'year' | 'month' | 'day'
  /** The text around the year. */
  around: (month: number, day: number) => readonly [before: string, after: string]
  /** Years are written without their sign, and this form is for those of one era. */
  era?: 'bce'
}

const twoDigits = (value: number) => String(value).padStart(2, '0')
const english = (month: number) => ENGLISH_MONTHS[month - 1]
const short = (month: number) => ENGLISH_MONTHS[month - 1].slice(0, 3)
const spanish = (month: number) => SPANISH_MONTHS[month - 1]

/** Positions are part of the snapshot, version 2: only ever append, up to `FORMS_PER_PREFIX`. */
const FORMS: readonly DateForm[] = [
  { needs: 'year', around: () => ['', ''] },
  { needs: 'year', around: () => ['', ' BC'], era: 'bce' },
  { needs: 'year', around: () => ['AD ', ''] },
  { needs: 'month', around: (month) => [`${english(month)} `, ''] },
  { needs: 'month', around: (month) => [`${short(month)} `, ''] },
  { needs: 'month', around: (month) => [`${spanish(month)} `, ''] },
  { needs: 'month', around: (month) => [`${spanish(month)} de `, ''] },
  { needs: 'day', around: (month, day) => [`${day} ${english(month)} `, ''] },
  { needs: 'day', around: (month, day) => [`${twoDigits(day)} ${english(month)} `, ''] },
  { needs: 'day', around: (month, day) => [`${day} ${short(month)} `, ''] },
  { needs: 'day', around: (month, day) => [`${twoDigits(day)} ${short(month)} `, ''] },
  { needs: 'day', around: (month, day) => [`${english(month)} ${day}, `, ''] },
  { needs: 'day', around: (month, day) => [`${short(month)} ${day}, `, ''] },
  { needs: 'day', around: (month, day) => [`${day} ${spanish(month)} `, ''] },
  { needs: 'day', around: (month, day) => [`${day} de ${spanish(month)} de `, ''] },
  { needs: 'day', around: (month, day) => [`${twoDigits(day)}/${twoDigits(month)}/`, ''] },
  { needs: 'day', around: (month, day) => [`${twoDigits(month)}/${twoDigits(day)}/`, ''] },
  { needs: 'day', around: (month, day) => ['', `-${twoDigits(month)}-${twoDigits(day)}`] },
]
const FORMS_PER_PREFIX = 32
const FIRST_WHOLE_DATE = FORMS.findIndex(({ needs }) => needs === 'day')

/** The same goes for these. None is the beginning of another, except the empty one. */
const PREFIXES: readonly string[] = [
  ...['', 'about ', 'About ', 'abt ', 'Abt ', 'abt. ', 'Abt. ', 'circa ', 'ca. ', 'c. '],
  ...['cerca de ', 'hacia ', 'before ', 'after ', 'antes de ', 'después de '],
]

/**
 * Turns the numbers of a date into the text people write, and back. A tree has
 * the same few days of the year again and again, so an instance keeps the text
 * around each year: use one for a whole tree.
 */
export class WrittenDates {
  /** By style, then by month and day. */
  readonly #around = new Map<number, (readonly [string, string] | null)[]>()
  readonly #formalDays: string[] = []
  readonly #formalYears = new Map<number, string>()

  /**
   * The date in one of the ways people write it, or `null` when there is no such
   * way or the date lacks what it says. Months go from 1 to 12, days to 31.
   */
  written(style: number, year: number, month: number | null, day: number | null): string | null {
    const isBce = FORMS[style % FORMS_PER_PREFIX]?.era === 'bce'
    if (year < 0 !== isBce) return null
    let days = this.#around.get(style)
    if (days === undefined) this.#around.set(style, (days = []))
    const around = (days[dayKey(month, day)] ??= textAround(style, month, day))
    return around === null ? null : around[0] + Math.abs(year) + around[1]
  }

  /** The style in which `written` gives back exactly this text; `null` when none does. */
  styleOf(text: string, { year, month, day }: DatePoint): number | null {
    // Every form has the year in it, and most texts that have no style do not.
    if (!text.includes(String(Math.abs(year)))) return null
    let prefix = PREFIXES.findIndex((start) => start !== '' && text.startsWith(start))
    if (prefix === -1) prefix = 0
    // A year and nothing else is far shorter than a whole date.
    const isWholeDate = day !== null && text.length > PREFIXES[prefix].length + 7
    for (let form = isWholeDate ? FIRST_WHOLE_DATE : 0; form < FORMS.length; form++) {
      const style = prefix * FORMS_PER_PREFIX + form
      if (this.written(style, year, month, day) === text) return style
    }
    return null
  }

  /** The GEDCOM X formal date with nothing but these numbers in it. Years of four digits at most. */
  formal(year: number, month: number | null, day: number | null, isAbout: boolean): string | null {
    if (Math.abs(year) > LAST_CALENDAR_YEAR) return null
    const yearKey = isAbout ? year + 100_000 : year
    let start = this.#formalYears.get(yearKey)
    if (start === undefined) {
      const sign = (isAbout ? 'A' : '') + (year < 0 ? '-' : '+')
      start = sign + String(Math.abs(year)).padStart(4, '0')
      this.#formalYears.set(yearKey, start)
    }
    return start + (this.#formalDays[dayKey(month, day)] ??= formalDay(month, day))
  }
}

function dayKey(month: number | null, day: number | null): number {
  return (month ?? 0) * 32 + (day ?? 0)
}

function formalDay(month: number | null, day: number | null): string {
  if (month === null) return ''
  return `-${twoDigits(month)}${day === null ? '' : `-${twoDigits(day)}`}`
}

function textAround(
  style: number,
  month: number | null,
  day: number | null
): readonly [string, string] | null {
  const form = FORMS[style % FORMS_PER_PREFIX]
  const prefix = PREFIXES[Math.floor(style / FORMS_PER_PREFIX)]
  if (form === undefined || prefix === undefined) return null
  if (form.needs !== 'year' && month === null) return null
  if (form.needs === 'day' && day === null) return null
  const [before, after] = form.around(month ?? 0, day ?? 0)
  return [prefix + before, after]
}
