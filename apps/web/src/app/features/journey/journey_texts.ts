import { Injectable, computed, inject } from '@angular/core'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { TreeStore } from '../../core/tree/tree.store'
import type { JourneyPersonsPage, JourneyStep } from '../../core/tree/tree_view_models'
import { countryName } from '../../domain/fan/country_name'
import type { JourneyNews } from '../../domain/journey/journey_news'
import type { CountryBirths, JourneyRow } from '../../domain/journey/journey_row'
import { listed } from '../../domain/listed'
import { numberText } from '../../domain/number_text'
import type { NestedPhrase } from '../../domain/phrase'
import { pluralKey } from '../../domain/plural_key'
import { writtenPlacePhrase } from '../../domain/tree/written_place'
import { yearText } from '../../domain/year_text'
import { namePlaceholderKey } from '../../domain/tree/name_placeholder'

/** A sentence names this many countries, and counts the others. */
const MOST_NAMED = 4
/** The words under the map have room for so many moves. */
const MOST_MOVES = 2
/** Farther than "Tus sextos abuelos" a generation is a number. */
const FARTHEST_NAMED = 7

/** What this page says of a step, in the language of the app. */
@Injectable()
export class JourneyTexts {
  private readonly phrases = inject(PhraseTexts)
  private readonly store = inject(TreeStore)
  /** Asking the browser for a name is slow, and every step asks for the same ones. */
  private readonly names = computed(() => {
    const language = this.phrases.language()
    const known = new Map<string, string>()
    return (code: string) => {
      const name = known.get(code) ?? countryName(code, language)
      known.set(code, name)
      return name
    }
  })

  key(key: string, params: NestedPhrase['params'] = {}): string {
    return this.phrases.key(key, params)
  }

  /** A key with `.one` and `.other`. */
  counted(key: string, count: number, params: Record<string, string> = {}): string {
    const said = { count: this.number(count) }
    return this.key(pluralKey(key, count, this.phrases.language()), { ...said, ...params })
  }

  number(value: number): string {
    return numberText(value, this.phrases.language())
  }

  country(code: string): string {
    return this.names()(code)
  }

  /** "hacia 1710"; "c. 1650" when it is worked out; that there are no dates. */
  year({ year }: Pick<JourneyRow, 'year'>): string {
    if (year === null) return this.key('thread.undated')
    const text = yearText(year, this.phrases.language())
    return year.isEstimate ? text : this.key('journey.around', { year: text })
  }

  /** "Tus bisabuelos"; "Sus bisabuelos" to whoever looks at somebody else's. */
  relatives(generation: number): string {
    const who = this.store.whoLooks()
    const whose = who === 'looking' || who === 'watching' ? 'theirs' : 'yours'
    return generation <= FARTHEST_NAMED
      ? this.key(`people.${whose}.${generation}`)
      : this.key('journey.generation', { generation: this.number(generation) })
  }

  /** "Tus bisabuelos, hacia 1900"; far back they have no name, only a number. */
  who(row: JourneyRow): string {
    return `${this.relatives(row.generation)}, ${this.year(row)}`
  }

  /** "De España a México: 3 veces." Who moved between two generations, the largest first. */
  moved({ moves }: JourneyStep): string {
    if (moves.length === 0) return this.key('journey.stayed')
    const said = moves
      .slice(0, MOST_MOVES)
      .map(({ from, to, count }) =>
        this.counted('journey.moved', count, { from: this.country(from), to: this.country(to) })
      )
    const others = moves.slice(MOST_MOVES).reduce((sum, { count }) => sum + count, 0)
    return [...said, ...(others > 0 ? [this.counted('journey.movedElsewhere', others)] : [])].join(
      ' '
    )
  }

  /** "Generación 9 · hacia 1710". */
  title(row: JourneyRow): string {
    return `${this.key('journey.generation', { generation: this.number(row.generation) })} · ${this.year(row)}`
  }

  /** How many the tree knows of this step, and of how many. */
  known(row: JourneyRow): string {
    const { known, possible, year } = row
    const generation = this.number(row.generation)
    const step =
      year === null
        ? this.key('journey.at', { generation })
        : this.key('journey.atYear', { generation, year: this.year(row) })
    if (known === 0) return this.key('journey.nobody', { step })
    if (possible === null) return this.counted('journey.known', known, { step })
    return known === possible
      ? this.counted('journey.all', known, { step })
      : this.counted('journey.knownOf', known, { step, possible: this.number(possible) })
  }

  /** "Nacieron 51 en México y 1 en España; de 6 no sabemos el lugar." */
  born({ countries, known, located }: JourneyRow): string {
    if (known === 0) return ''
    if (located === 0) return this.counted('journey.bornNowhere', known)
    const places = this.countries(countries)
    const unknown = known - located
    const key = pluralKey('journey.born', located, this.phrases.language())
    const born = this.key(key, { places })
    return unknown === 0 ? `${born}.` : this.counted('journey.bornUnknown', unknown, { born })
  }

  /** "51 en México, 3 en España y 7 en otros 2 países". */
  private countries(countries: readonly CountryBirths[]): string {
    // Counting a single other one would take as much room as naming it.
    const named = countries.length === MOST_NAMED + 1 ? countries.length : MOST_NAMED
    const others = countries.slice(named)
    return this.list([
      ...countries.slice(0, named).map(({ countryCode, count }) =>
        this.key('journey.inCountry', {
          ...{ count: this.number(count), country: this.country(countryCode) },
        })
      ),
      ...(others.length === 0
        ? []
        : [
            this.key('journey.inOthers', {
              count: this.number(others.reduce((sum, { count }) => sum + count, 0)),
              countries: this.number(others.length),
            }),
          ]),
    ])
  }

  news(news: JourneyNews, legendCutoffYear: number): string {
    switch (news.kind) {
      case 'largest':
        return this.key('journey.news.largest', {
          country: this.country(news.countryCode),
        })
      case 'legend':
        return this.key('journey.news.legend', {
          year: yearText({ year: legendCutoffYear, isEstimate: false }, this.phrases.language()),
        })
      default: {
        const { kind, countryCodes } = news
        const names = countryCodes.map((code) => this.country(code))
        const language = this.phrases.language()
        return this.key(pluralKey(`journey.news.${kind}`, names.length, language), {
          countries: this.list(names),
        })
      }
    }
  }

  /** Never empty, and never why: somebody living looks like anybody without a name. */
  person({ id, name }: { id: string; name: string }): string {
    // Whoever lives says so nowhere here: only the two of a device have words of their own.
    return name.trim() || this.key(namePlaceholderKey({ id, living: false }))
  }

  /** "octavo abuelo · 1712 · Vexmouth, España". */
  personDetail({ kinship, year, place, legendary }: JourneyPersonsPage['rows'][number]): string {
    const language = this.phrases.language()
    const written = writtenPlacePhrase(place, language)
    return [
      kinship[language],
      year === null
        ? this.key('thread.undated')
        : year.event === 'death'
          ? this.key('thread.died', { year: yearText(year, language) })
          : yearText(year, language),
      ...(written === null ? [] : [this.phrases.say(written)]),
      ...(legendary ? [this.key('person.legendary')] : []),
    ].join(' · ')
  }

  /** The largest few, for a cell of the table: "México 51". */
  largest({ countries }: JourneyRow): string[] {
    return countries
      .slice(0, 3)
      .map(({ countryCode, count }) => `${this.country(countryCode)} ${this.number(count)}`)
  }

  private list(items: readonly string[]): string {
    return listed(items, this.phrases.language())
  }
}
