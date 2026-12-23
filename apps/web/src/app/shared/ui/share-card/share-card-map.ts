import { frameBoxes, marked, type MapCountry, type MapWorld } from '../world-map/map-marks'
import type { MapTone } from '../world-map/map-tones'
import { framed, onScreen } from '../world-map/map-window'
import type { MapShade } from '../world-map/world-map.component'
import type { PlacedDrawing } from './share-card-drawing'
import type { CardArea, CardShape, CardTone } from './share-card-marks'

const SMALLEST = 340
const TALLEST = 860
/** The map is framed and marked as on a phone, and then enlarged: the card is seen that small. */
const PIXELS = 2.4
const MARK = 13

const INKS: Record<Exclude<MapTone, 'guess'>, CardTone> = {
  'class-1': 'ramp-1',
  'class-2': 'ramp-3',
  'class-3': 'ramp-4',
  'class-4': 'ramp-6',
}

/** The countries of origin in ink, framed as on the page of the map. */
export function layoutMap(
  {
    world,
    shades,
    frame,
  }: { world: MapWorld; shades: readonly MapShade[]; frame: readonly string[] },
  room: Pick<CardArea, 'width' | 'height'>
): PlacedDrawing | null {
  const height = Math.min(room.height, TALLEST)
  if (height < SMALLEST) return null
  const byCode = new Map(world.countries.map((country) => [country.code, country]))
  const countries = (codes: readonly string[]) => codes.flatMap((code) => byCode.get(code) ?? [])
  const window = framed(
    frameBoxes(countries(frame)),
    { width: room.width / PIXELS, height: height / PIXELS },
    world
  )
  const tones = new Map(shades.map(({ code, tone }) => [code, tone]))
  const shaded = countries(shades.map(({ code }) => code))
  return {
    height,
    at: (left, top) => {
      const clip = { x: left, y: top, width: room.width, height }
      const place = {
        ...{ x: left + window.x * PIXELS, y: top + window.y * PIXELS },
        ...{ scale: window.scale * PIXELS, clip },
      }
      const land = (path: string): CardShape => ({
        ...{ ...place, path, fill: 'surface-2', line: { tone: 'hairline', width: 1.5 } },
      })
      const country = ({ code, path }: MapCountry): CardShape[] => {
        const tone = tones.get(code)
        if (path === undefined) return []
        if (tone === undefined) return [land(path)]
        return [
          tone === 'guess'
            ? { ...place, path, hatch: 'ink-2', line: { tone: 'ink-2', width: 2 } }
            : { ...place, path, fill: INKS[tone], line: { tone: 'surface-0', width: 2 } },
        ]
      }
      const isIn = ({ x, y }: { x: number; y: number }) =>
        x > left + MARK && x < left + room.width - MARK && y > top + MARK && y < top + height - MARK
      return {
        runs: [],
        boxes: [],
        shapes: [
          { ...place, path: world.outline, line: { tone: 'hairline', width: 2 } },
          { ...place, path: world.graticule, line: { tone: 'hairline', width: 1 } },
          land(world.land),
          ...world.countries.filter(({ code }) => !tones.has(code)).flatMap(country),
          ...shaded.flatMap(country),
        ],
        // The first ones last, over the others.
        rings: marked(shaded, window.scale)
          .reverse()
          .flatMap(({ code, point }) => {
            const on = onScreen(window, point)
            const middle = { x: left + on.x * PIXELS, y: top + on.y * PIXELS }
            const tone = tones.get(code)
            if (!isIn(middle) || tone === undefined) return []
            return [
              { ...middle, radius: MARK, line: null, tone: 'surface-0' as const },
              ...(tone === 'guess'
                ? []
                : [{ ...middle, radius: MARK - 4, line: null, tone: INKS[tone] }]),
              { ...middle, radius: MARK - 3, line: 2.5 },
            ]
          }),
      }
    },
  }
}
