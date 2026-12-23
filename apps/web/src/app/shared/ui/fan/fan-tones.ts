import type { BranchSlot } from '../branch/branch'

export type RampStep = 1 | 2 | 3 | 4 | 5 | 6

/**
 * How a sector looks. `crest` is paper with the colour of the branch along
 * its inner edge; `marked-about` is an outline where `marked` is filled;
 * `blank` is somebody known without a value, and `unknown` nobody.
 */
export type FanTone =
  | 'ink'
  | `crest-${BranchSlot}`
  | `branch-${BranchSlot}`
  | `ramp-${RampStep}`
  | 'marked'
  | 'marked-about'
  | 'quiet'
  | 'blank'
  | 'unknown'

/** The fill and the edge of a sector, and of its sample in a legend. */
export const FAN_SHAPES: Record<FanTone, string> = {
  'ink': 'fill-ink-1 stroke-surface-0',
  'crest-1': 'fill-surface-1 stroke-surface-0',
  'crest-2': 'fill-surface-1 stroke-surface-0',
  'crest-3': 'fill-surface-1 stroke-surface-0',
  'crest-4': 'fill-surface-1 stroke-surface-0',
  'branch-1': 'fill-branch-1 stroke-surface-0',
  'branch-2': 'fill-branch-2 stroke-surface-0',
  'branch-3': 'fill-branch-3 stroke-surface-0',
  'branch-4': 'fill-branch-4 stroke-surface-0',
  'ramp-1': 'fill-ramp-1 stroke-surface-0',
  'ramp-2': 'fill-ramp-2 stroke-surface-0',
  'ramp-3': 'fill-ramp-3 stroke-surface-0',
  'ramp-4': 'fill-ramp-4 stroke-surface-0',
  'ramp-5': 'fill-ramp-5 stroke-surface-0',
  'ramp-6': 'fill-ramp-6 stroke-surface-0',
  'marked': 'fill-ink-2 stroke-surface-0',
  'marked-about': 'fill-surface-1 stroke-ink-2',
  'quiet': 'fill-surface-2 stroke-hairline-strong',
  'blank': 'fill-surface-0 stroke-hairline-strong',
  'unknown': 'fill-none stroke-hairline-strong [stroke-dasharray:2_3]',
}

/** The ink of a text on that sector; scripts/check-contrast.mjs checks the pairs. */
export const FAN_INKS: Record<FanTone, string> = {
  'ink': 'fill-surface-1',
  'crest-1': 'fill-ink-1',
  'crest-2': 'fill-ink-1',
  'crest-3': 'fill-ink-1',
  'crest-4': 'fill-ink-1',
  // Nothing reads well on all four: the names of the branches stand on paper.
  'branch-1': 'fill-none',
  'branch-2': 'fill-none',
  'branch-3': 'fill-none',
  'branch-4': 'fill-none',
  'ramp-1': 'fill-ink-1',
  'ramp-2': 'fill-ink-1',
  'ramp-3': 'fill-on-ramp-3',
  'ramp-4': 'fill-surface-1',
  'ramp-5': 'fill-surface-1',
  'ramp-6': 'fill-surface-1',
  'marked': 'fill-surface-1',
  'marked-about': 'fill-ink-1',
  'quiet': 'fill-ink-1',
  'blank': 'fill-ink-1',
  'unknown': 'fill-ink-1',
}

/** The line along the inner edge of a crest. */
export const FAN_CRESTS: Partial<Record<FanTone, string>> = {
  'crest-1': 'stroke-branch-1',
  'crest-2': 'stroke-branch-2',
  'crest-3': 'stroke-branch-3',
  'crest-4': 'stroke-branch-4',
}
