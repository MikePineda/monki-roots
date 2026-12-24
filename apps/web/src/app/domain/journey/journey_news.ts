import type { JourneyRow } from './journey_row'

/** What happens at a step, going back. */
export type JourneyNews =
  /** Countries nobody nearer was born in. */
  | { kind: 'appear'; countryCodes: string[] }
  /** The country with the most ancestors is another one from here on. */
  | { kind: 'largest'; countryCode: string }
  /** Countries with somebody here and nobody any farther. */
  | { kind: 'left'; countryCodes: string[] }
  /** The typical year goes past the legendary cutoff. */
  | { kind: 'legend' }

/**
 * The news of each row, in this order: appear, largest, left, legend. `home` is the country the
 * journey starts from; without it, the largest one of the first row where a place is known.
 * `met` are other countries that nearer steps, not among the rows, already had.
 *
 * - A country appears once: coming back after a gap is no news.
 * - The largest gives way only to a country that has more by itself. In a tie it stays.
 * - A country is left at its last row, when places are still known farther back and somebody
 *   nearer was born there too: one that is seen once has already been news.
 */
export function journeyNews(
  rows: readonly JourneyRow[],
  home: string | null,
  legendCutoffYear: number,
  met: readonly string[] = []
): JourneyNews[][] {
  const start = home === null ? startOf(rows) : [home]
  const first = new Map<string, number>([...start, ...met].map((code) => [code, -1]))
  const last = new Map<string, number>()
  rows.forEach(({ countries }, at) => {
    for (const { countryCode } of countries) {
      if (!first.has(countryCode)) first.set(countryCode, at)
      last.set(countryCode, at)
    }
  })
  const lastLocated = rows.map(({ located }) => located > 0).lastIndexOf(true)
  const legend = rows.findIndex(({ year }) => year !== null && year.year < legendCutoffYear)
  let largest = start.length === 1 ? start[0] : null

  return rows.map((row, at) => {
    const codes = row.countries.map(({ countryCode }) => countryCode)
    const news: JourneyNews[] = []
    const appeared = codes.filter((code) => first.get(code) === at)
    if (appeared.length > 0) news.push({ kind: 'appear', countryCodes: appeared })
    const [top, second] = row.countries
    if (top && top.count > (second?.count ?? 0) && top.countryCode !== largest) {
      largest = top.countryCode
      news.push({ kind: 'largest', countryCode: top.countryCode })
    }
    const left = codes.filter((code) => last.get(code) === at && first.get(code)! < at)
    if (left.length > 0 && at < lastLocated) news.push({ kind: 'left', countryCodes: left })
    if (at === legend) news.push({ kind: 'legend' })
    return news
  })
}

function startOf(rows: readonly JourneyRow[]): string[] {
  const countries = rows.find(({ located }) => located > 0)?.countries ?? []
  return countries
    .filter(({ count }) => count === countries[0].count)
    .map(({ countryCode }) => countryCode)
}
