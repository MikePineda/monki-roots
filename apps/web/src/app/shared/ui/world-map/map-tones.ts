/** How a country is shaded: four classes, faintest first, or hatched for a guess. */
export type MapTone = 'class-1' | 'class-2' | 'class-3' | 'class-4' | 'guess'
/** The width of a line between two countries. */
export type MapWeight = 1 | 2 | 3

/** Four steps of the ramp far enough apart to be told by eye. */
export const MAP_FILLS: Record<MapTone, string> = {
  'class-1': 'fill-ramp-1',
  'class-2': 'fill-ramp-3',
  'class-3': 'fill-ramp-4',
  'class-4': 'fill-ramp-6',
  'guess': 'fill-surface-1',
}
/** The same for a mark, which is a dot of a line. */
export const MAP_DOTS: Record<MapTone, string> = {
  'class-1': 'stroke-ramp-1',
  'class-2': 'stroke-ramp-3',
  'class-3': 'stroke-ramp-4',
  'class-4': 'stroke-ramp-6',
  'guess': 'stroke-surface-1',
}
/** Pixels, whatever the scale. */
export const MOVE_WIDTHS: Record<MapWeight, number> = { 1: 1.5, 2: 3, 3: 5 }
