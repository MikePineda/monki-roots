import { Injectable, inject } from '@angular/core'
import type { JourneyStep } from '../../core/tree/tree_view_models'
import { dotSize } from '../../domain/journey/dot_size'
import { countryTone, type CountryTone } from '../../domain/journey/journey_colours'
import { projected } from '../../domain/origins/map_projection'
import type { JourneyLegendEntry } from '../../shared/ui/journey/journey-legend.component'
import type { JourneyDot, JourneyLine } from '../../shared/ui/journey/journey-map.component'
import { JourneyTexts } from './journey_texts'

const TONES: readonly CountryTone[] = [1, 2, 3, 4, 5, 'other']

/** A step as marks of the map, what they mean and what they leave out. */
@Injectable()
export class JourneyMarks {
  private readonly texts = inject(JourneyTexts)

  /** `countryCodes` are those of the whole journey, most ancestors first: they give the colours. */
  of(step: JourneyStep, countryCodes: readonly string[]) {
    const dots: JourneyDot[] = step.dots.map(({ lat, lng, countryCode, count }) => ({
      point: projected(lat, lng),
      tone: countryTone(countryCodes, countryCode),
      size: dotSize(count),
    }))
    const before = step.before.map(({ lat, lng }) => projected(lat, lng))
    const lines: JourneyLine[] = step.routes.map(({ from, to, count }) => ({
      ...{ from: projected(from.lat, from.lng), to: projected(to.lat, to.lng) },
      weight: dotSize(count),
    }))
    return {
      ...{ dots, before, lines, remarks: this.remarks(step) },
      legend: this.legend(new Set(dots.map(({ tone }) => tone)), countryCodes, {
        before: before.length > 0,
        route: lines.length > 0,
      }),
    }
  }

  /** Only what is drawn. */
  private legend(
    drawn: ReadonlySet<CountryTone>,
    countryCodes: readonly string[],
    has: { before: boolean; route: boolean }
  ): JourneyLegendEntry[] {
    return [
      ...TONES.filter((tone) => drawn.has(tone)).map((tone) => ({
        mark: tone,
        label:
          tone === 'other'
            ? this.texts.key('journey.mark.other')
            : this.texts.country(countryCodes[(tone as number) - 1]),
      })),
      ...(['before', 'route'] as const)
        .filter((mark) => has[mark])
        .map((mark) => ({ mark, label: this.texts.key(`journey.mark.${mark}`) })),
    ]
  }

  /** What the map leaves out. */
  private remarks({ withoutPoint, routes, crossings }: JourneyStep): string[] {
    const drawn = routes.reduce((sum, { count }) => sum + count, 0)
    return [
      ...(withoutPoint > 0 ? [this.texts.counted('journey.withoutPoint', withoutPoint)] : []),
      ...(drawn < crossings
        ? [
            this.texts.key('journey.someRoutes', {
              drawn: this.texts.number(drawn),
              crossings: this.texts.number(crossings),
            }),
          ]
        : []),
    ]
  }
}
