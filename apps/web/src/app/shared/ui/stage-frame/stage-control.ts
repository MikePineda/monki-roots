/**
 * A button on a drawing that one moves and enlarges: a circle of 48px with one icon, as an
 * `rt-round-button` is. Where it stands is another class.
 */
export const STAGE_CONTROL =
  'flex size-(--target) shrink-0 cursor-pointer items-center justify-center rounded-full border ' +
  'border-hairline-strong bg-surface-0 text-accent transition-colors ' +
  'not-disabled:hover:border-accent not-disabled:hover:bg-accent-soft ' +
  'not-disabled:hover:text-accent-hover not-disabled:active:text-accent-pressed ' +
  'disabled:cursor-default disabled:text-ink-3'

/** The same on a drawing in the page of a desktop: a pill of 44px that says what it does. */
export const STAGE_PILL =
  'type-label inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full ' +
  'border border-hairline-strong bg-surface-0 px-4 text-accent transition-colors ' +
  'not-disabled:hover:border-accent not-disabled:hover:bg-accent-soft ' +
  'not-disabled:hover:text-accent-hover not-disabled:active:text-accent-pressed ' +
  'disabled:cursor-default disabled:text-ink-3'

/** The drawing itself while it has the whole screen: to every edge, also under a notch. */
export const WHOLE_STAGE = 'visible fixed inset-0 z-10 block bg-surface-0'

/** Its controls then, in a row at the top. The way out is alone at the other end. */
export const WHOLE_STAGE_CONTROLS =
  'absolute z-10 flex gap-2 top-[max(--spacing(2),env(safe-area-inset-top))] ' +
  'left-[max(--spacing(2),env(safe-area-inset-left))]'

export const WHOLE_STAGE_EXIT =
  'fixed z-10 top-[max(--spacing(2),env(safe-area-inset-top))] ' +
  'right-[max(--spacing(2),env(safe-area-inset-right))]'
