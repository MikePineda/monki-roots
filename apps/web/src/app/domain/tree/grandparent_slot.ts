import type { GrandparentBranch } from '@monkiroots/shared'

/** The place of a grandparent among the four: it picks their colour and marker, and names them in an address. */
export type GrandparentSlot = 1 | 2 | 3 | 4

export const GRANDPARENT_SLOTS: Record<GrandparentBranch, GrandparentSlot> = {
  fathersFather: 1,
  fathersMother: 2,
  mothersFather: 3,
  mothersMother: 4,
}

/** In the order of the slots. */
export const GRANDPARENTS = Object.keys(GRANDPARENT_SLOTS) as GrandparentBranch[]
