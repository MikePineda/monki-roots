import type { TreeDrawing, TreeMark } from './family-tree-marks'

export type TreeStep = 'father' | 'mother' | 'down' | 'left' | 'right'

const isSomewhere = ({ kind }: TreeMark) => kind === 'person' || kind === 'more'

/**
 * Where a step of the keyboard leads, by the ids of the places; `null` when nobody is
 * there. A gap is no stop: there is nothing to do in it.
 */
export function stepOnTree(
  drawing: TreeDrawing,
  from: string,
  step: TreeStep,
  canStop: (mark: TreeMark) => boolean = () => true
): string | null {
  const canTake = (mark: TreeMark) => isSomewhere(mark) && canStop(mark)
  const { ancestors, partners, children } = drawing
  const above = ancestors.findIndex(({ id }) => id === from)
  if (step === 'left' || step === 'right') {
    const generation = ancestors[above]?.generation ?? 0
    const row: readonly TreeMark[] = children.some(({ id }) => id === from)
      ? children
      : [
          ...ancestors.filter((mark) => mark.generation === generation),
          ...(generation === 0 ? partners : []),
        ]
    const stops = row.filter(canTake)
    const at = stops.findIndex(({ id }) => id === from)
    return stops[at + (step === 'left' ? -1 : 1)]?.id ?? null
  }
  if (step === 'down') {
    if (above === 0) return children[0]?.id ?? null
    if (above > 0) return ancestors[ancestors[above].child].id
    const partner = partners.findIndex(({ id }) => id === from)
    return children.find((child) => partner >= 0 && child.partner === partner)?.id ?? null
  }
  if (above >= 0) {
    const [father, mother] = ancestors.filter(({ child }) => child === above)
    // One mark stands for both parents beyond the edge.
    const to = step === 'father' ? father : (mother ?? father)
    return to !== undefined && canTake(to) ? to.id : null
  }
  const child = children.find(({ id }) => id === from)
  if (child === undefined) return null
  return step === 'father' ? ancestors[0].id : (partners[child.partner]?.id ?? null)
}

/** The next place of the same person, round and round; `null` when there is only one. */
export function otherPlace({ ancestors, partners, children }: TreeDrawing, id: string) {
  const all: TreeMark[] = [...ancestors, ...partners, ...children]
  const key = all.find((mark) => mark.id === id)?.key
  const places = all.filter((mark) => mark.kind === 'person' && mark.key === key)
  if (places.length < 2) return null
  return places[(places.findIndex((mark) => mark.id === id) + 1) % places.length].id
}
