/**
 * The plate a drawing stands on, for the ones that are as wide as they are tall (`rt-fan`,
 * `rt-star-chart`). In the page it goes from gutter to gutter on a phone, and on a desktop it
 * takes the room that its page leaves, with its words beside the drawing and never over it.
 * In the window of a small laptop the pills take two rows and the words would leave no drawing:
 * there they are only behind "Más opciones", which has them on every screen.
 */
export const STAGE_IN_THE_PAGE = '@container relative flex min-w-0 flex-col desktop:flex-1'

export const PLATE_IN_THE_PAGE =
  'flex min-w-0 flex-col rounded-md bg-surface-1 p-1 desktop:min-h-96 desktop:flex-1 desktop:gap-3 ' +
  'desktop:rounded-lg desktop:p-3 desktop:pt-30 desktop:@2xl:flex-row desktop:@2xl:pt-17'

export const PLATE_OVER_ALL =
  'flex h-full flex-col bg-surface-1 desktop:flex-row desktop:gap-3 desktop:p-3'

/** What the drawing means, in words, at the bottom left of the plate of a desktop. */
export const PLATE_WORDS =
  'hidden max-h-full shrink-0 overflow-y-auto rounded-md bg-surface-0 p-3 empty:hidden ' +
  '@2xl:not-empty:block @2xl:-order-1 @2xl:w-50 @2xl:self-end'

/**
 * The plate of a map, which is wider than tall and keeps its own paper, the sea: what it
 * means is a strip at its foot on a desktop, where a card would stand on a country.
 */
export const MAP_PLATE_IN_THE_PAGE =
  'flex min-w-0 flex-col rounded-md bg-surface-1 p-1 desktop:min-h-96 desktop:flex-1 desktop:gap-3 ' +
  'desktop:rounded-lg desktop:p-3'

export const MAP_PLATE_OVER_ALL = 'flex h-full flex-col bg-surface-1 desktop:gap-3 desktop:p-3'

/** Room for the pills over a map that has them. */
export const UNDER_THE_PILLS = ' desktop:pt-30 desktop:@2xl:pt-17'
