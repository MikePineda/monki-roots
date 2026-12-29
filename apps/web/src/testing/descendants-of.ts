import type { TreeData } from '@monkiroots/shared'
import type { LineStep } from '../app/domain/tree/descendant_line'
import type { DescendantViewer } from '../app/domain/tree/descendant_viewer'

/** The id of the recorded child that a tree is given to compare a viewer it does not have with. */
export const RECORDED_CHILD = 'kid'

/** Somebody the tree does not have, a child, a grandchild or a great-grandchild, with or without a second ancestor. */
export interface OutsideCase {
  personId: string
  /** What that person is to the child the viewer descends through. */
  role: LineStep
  partnerId: string | null
}

/** The ways up that the cases use: through a mother, and through a father and then a mother. */
const BETWEEN: readonly LineStep[][] = [[], ['mother'], ['father', 'mother']]

export function descendantOf(
  { personId, role, partnerId }: OutsideCase,
  steps: 1 | 2 | 3
): DescendantViewer {
  return { personId, line: [...BETWEEN[steps - 1], role], partnerId }
}

/**
 * The same tree with a record for a child of those persons, of whom nothing is known: no
 * name, no date, alive. It is all that a viewer the tree does not have is, one step below,
 * except for being a record.
 */
export function withRecordedChild(
  tree: TreeData,
  { personId, role, partnerId }: OutsideCase
): TreeData {
  const blank = {
    ...{ id: RECORDED_CHILD, givenName: '', surname: '', displayName: '' },
    ...{ gender: 'unknown' as const, living: true, birth: null, death: null, sourceCount: null },
  }
  const link = (parentId: string, as: LineStep) => ({
    ...{ childId: RECORDED_CHILD, parentId, role: as },
    ...{ lineage: 'unknown' as const, preferred: true },
  })
  const parents = [link(personId, role)]
  if (partnerId !== null) parents.push(link(partnerId, role === 'mother' ? 'father' : 'mother'))
  return {
    ...tree,
    persons: [...tree.persons, blank],
    parentLinks: [...tree.parentLinks, ...parents],
  }
}

/** A viewer the tree does not have, below a man of it unless the tree says otherwise. */
export function below(
  personId: string,
  steps: 1 | 2 | 3,
  partnerId: string | null = null
): DescendantViewer {
  return descendantOf({ personId, role: 'father', partnerId }, steps)
}
