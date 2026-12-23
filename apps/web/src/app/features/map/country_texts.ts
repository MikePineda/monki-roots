import { Injectable, computed, inject } from '@angular/core'
import type { CountryOrigins } from '@monkiroots/shared'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { countryName } from '../../domain/fan/country_name'
import { numberText } from '../../domain/number_text'
import { bornIn, isGuess } from '../../domain/origins/origin_counts'
import { pluralKey } from '../../domain/plural_key'
import { yearText } from '../../domain/year_text'

/** What this page says of a country, in the language of the app. */
@Injectable()
export class CountryTexts {
  private readonly texts = inject(PhraseTexts)
  /** Asking the browser for a name is slow, and a list asks for them all at every century. */
  private readonly names = computed(() => {
    const language = this.texts.language()
    const known = new Map<string, string>()
    return (code: string) => {
      const name = known.get(code) ?? countryName(code, language)
      known.set(code, name)
      return name
    }
  })

  name(code: string): string {
    return this.names()(code)
  }

  number(value: number): string {
    return numberText(value, this.texts.language())
  }

  /** "12 antepasados": a key with `.one` and `.other`. */
  counted(key: string, count: number, params: Record<string, string> = {}): string {
    return this.texts.key(pluralKey(key, count, this.texts.language()), {
      count: this.number(count),
      ...params,
    })
  }

  /** "3 de ellos, aproximado"; nothing when every place is certain. */
  doubt(country: CountryOrigins): string | undefined {
    if (country.approximate === 0) return undefined
    return isGuess(country)
      ? this.texts.key('map.onlyGuess')
      : this.counted('map.approximate', country.approximate)
  }

  /** "1102–1890", one year, or that no birth has one. */
  years({ earliestYear, latestYear }: CountryOrigins): string {
    const text = (year: number) => yearText({ year, isEstimate: false }, this.texts.language())
    if (earliestYear === null || latestYear === null) return this.texts.key('thread.undated')
    if (earliestYear === latestYear) return text(earliestYear)
    return this.texts.key('map.years', { from: text(earliestYear), to: text(latestYear) })
  }

  births(country: CountryOrigins): string {
    return this.counted('map.births', bornIn(country))
  }
}
