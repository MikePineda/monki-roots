import type { TreeDrawing, TreeMark } from './family-tree-marks'

export type TreeStep = 'father' | 'mother' | 'down' | 'left' | 'right'

const isSomewhere = ({ kind }: TreeMark) =>
  kind === 'person' || kind === 'reference' || kind === 'more'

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

/**
 * Where else the same person is, round and round, after the last place that was visited:
 * from the full card to a reference, to the next one after coming back, and to the full card
 * from any other place. `null` when there is only one.
 */
export function otherPlace(
  { ancestors, partners, children }: TreeDrawing,
  id: string,
  visited: string | null = null
): string | null {
  const all: TreeMark[] = [...ancestors, ...partners, ...children]
  const key = all.find((mark) => mark.id === id)?.key
  const places = all.filter((mark) => isPlaceOf(mark, key))
  const home = places.find(({ kind }) => kind === 'person')
  if (places.length < 2 || home === undefined) return null
  if (home.id !== id) return home.id
  const others = places.filter((mark) => mark !== home)
  return others[(others.findIndex((mark) => mark.id === visited) + 1) % others.length].id
}

const isPlaceOf = ({ kind, key }: TreeMark, person: string | undefined) =>
  key === person && (kind === 'person' || kind === 'reference')
