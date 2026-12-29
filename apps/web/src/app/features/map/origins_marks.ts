import { Injectable, inject } from '@angular/core'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import type { OriginsPeriod } from '../../core/tree/tree_view_models'
import {
  classRange,
  countryClass,
  moveClass,
  type CountryClass,
} from '../../domain/origins/country_class'
import { bornIn, bornInAll, isGuess } from '../../domain/origins/origin_counts'
import type { OriginsLayer } from '../../domain/origins/origins_address'
import type { MapLegendEntry } from '../../shared/ui/world-map/world-map-legend.component'
import type { MapLine, MapShade } from '../../shared/ui/world-map/world-map.component'
import { CountryTexts } from './country_texts'

/** More lines than this hide the map; the table has them all. */
export const DRAWN_MOVES = 12
const CLASSES = [1, 2, 3, 4] as const

/** The countries of one stretch of time as marks of the map, and what the marks mean. */
@Injectable()
export class OriginsMarks {
  private readonly texts = inject(PhraseTexts)
  private readonly countries = inject(CountryTexts)

  /** Most births first, as the counts come. */
  shades(period: OriginsPeriod): MapShade[] {
    return period.countries.map((country) => ({
      code: country.countryCode,
      tone: isGuess(country) ? 'guess' : `class-${countryClass(bornIn(country))!}`,
    }))
  }

  lines(period: OriginsPeriod, layer: OriginsLayer): MapLine[] {
    if (layer === 'births') return []
    return period.moves
      .slice(0, DRAWN_MOVES)
      .map(({ from, to, count }) => ({ from, to, weight: moveClass(count) }))
  }

  legend(layer: OriginsLayer): MapLegendEntry[] {
    return [
      ...CLASSES.map((step) => ({
        ...{ id: `class-${step}`, tone: `class-${step}` as const },
        label: this.births(step),
      })),
      { id: 'guess', tone: 'guess', label: this.texts.key('map.guess') },
      ...(layer === 'births'
        ? []
        : ([1, 2, 3] as const).map((weight) => ({
            ...{ id: `move-${weight}`, weight },
            label: this.moves(weight),
          }))),
    ]
  }

  /** What is out of sight. The country of the viewer goes first: it is the one they look for. */
  outside(period: OriginsPeriod, codes: readonly string[], own: string | null): string {
    const outside = new Set(codes)
    if (period.countries.length === 0) return ''
    if (outside.size === 0) return this.texts.key('map.allInView')
    const countries = period.countries.filter(({ countryCode }) => outside.has(countryCode))
    const others = countries.filter(({ countryCode }) => countryCode !== own).length
    const births = this.countries.counted('map.birthCount', bornInAll(countries))
    if (own === null || !outside.has(own)) {
      return this.countries.counted('map.outside', others, { births })
    }
    const country = this.countries.name(own)
    if (others > 0) return this.countries.counted('map.outsideOwnAnd', others, { births, country })
    return countries.length === 0
      ? this.texts.key('map.outsideOwnOnly', { country })
      : this.texts.key('map.outsideOwn', { births, country })
  }

  private births(step: CountryClass): string {
    const { from, to } = classRange(step)
    return to === null
      ? this.texts.key('map.classOrMore', { from: this.countries.number(from) })
      : this.texts.key('map.class', {
          from: this.countries.number(from),
          to: this.countries.number(to),
        })
  }

  private moves(weight: 1 | 2 | 3): string {
    const { from, to } = classRange(weight)
    return weight === 3 || to === null
      ? this.texts.key('map.movesOrMore', { from: this.countries.number(from) })
      : this.texts.key('map.movesClass', {
          from: this.countries.number(from),
          to: this.countries.number(to),
        })
  }
}
