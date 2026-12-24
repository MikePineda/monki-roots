/** A button on a drawing that one moves and enlarges. Where it stands is another class. */
export const STAGE_CONTROL =
  'flex size-(--target) shrink-0 cursor-pointer items-center justify-center rounded-sm border ' +
  'border-hairline-strong bg-surface-0 text-accent transition-colors hover:border-accent ' +
  'hover:text-accent-hover active:text-accent-pressed'

/** The drawing itself while it has the whole screen: to every edge, also under a notch. */
export const WHOLE_STAGE = 'visible fixed inset-0 z-10 block bg-surface-0'

/** Its controls then, in a row at the top. The way out is alone at the other end. */
export const WHOLE_STAGE_CONTROLS =
  'absolute z-10 flex gap-2 top-[max(--spacing(2),env(safe-area-inset-top))] ' +
  'left-[max(--spacing(2),env(safe-area-inset-left))]'

export const WHOLE_STAGE_EXIT =
  'fixed z-10 top-[max(--spacing(2),env(safe-area-inset-top))] ' +
  'right-[max(--spacing(2),env(safe-area-inset-right))]'
