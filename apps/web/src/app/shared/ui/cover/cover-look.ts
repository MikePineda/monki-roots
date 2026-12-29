/**
 * How what covers the page looks (docs/design/DESIGN.md, "Elevation & Depth"): the paper of
 * the page with an edge all round, because by night that paper is almost the colour of the
 * veiled page, and the veil behind it. Both come in 180ms, and not at all for whoever asked
 * for less motion (`--motion-base`).
 */
const COVER =
  'overflow-y-auto overscroll-contain border border-hairline-strong bg-surface-0 text-ink-1 ' +
  'transition-[translate,opacity] duration-(--motion-base) backdrop:bg-scrim ' +
  'backdrop:transition-opacity backdrop:duration-(--motion-base) starting:backdrop:opacity-0'

/**
 * A sheet: from the foot of the screen, as wide as the column of a phone, round at the top
 * and without an edge below. As tall as its content and never the whole screen: a strip of
 * the veiled page stays above it, and what is taller scrolls inside.
 */
export const SHEET =
  `${COVER} fixed inset-x-0 top-auto bottom-0 mx-auto mt-auto mb-0 w-full max-w-(--column-max) ` +
  'max-h-[calc(100dvh-var(--target)-env(safe-area-inset-top))] rounded-t-lg border-b-0 ' +
  'starting:translate-y-full'

/** From a desktop on (the `desktop` breakpoint, 1024px), a dialog in the middle, round all over. */
export const DIALOG_FROM_DESKTOP =
  'desktop:inset-0 desktop:m-auto desktop:h-fit desktop:w-(--dialog) desktop:max-w-[calc(100vw-var(--space-8))] ' +
  'desktop:max-h-[calc(100dvh-var(--space-12))] desktop:rounded-lg desktop:border-b ' +
  'desktop:starting:translate-y-0 desktop:starting:opacity-0'

/** Inside either: 16px at the sides, and the home indicator of a phone below. */
export const COVER_BODY = 'px-4 pt-3 pb-[max(--spacing(4),env(safe-area-inset-bottom))]'

/**
 * The head: the title, and the way out at the top right. With large text the way out goes
 * above the title instead of squeezing it.
 */
export const COVER_HEAD = 'mb-3 flex flex-wrap-reverse items-center justify-end gap-x-3'
export const COVER_TITLES = 'min-w-0 flex-1 basis-[10rem]'
/** The title takes the focus when the cover opens: it is read, not pressed, so it has no ring. */
export const COVER_TITLE = 'type-title wrap-anywhere outline-none'
export const COVER_LEAD = 'type-body wrap-anywhere text-ink-2'
