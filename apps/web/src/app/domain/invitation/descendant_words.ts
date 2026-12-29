import type { DescendantSteps } from '../tree/descendant_viewer'

type Gender = 'male' | 'female' | 'unknown'

const DESCENDANTS = { 1: 'child', 2: 'grandchild', 3: 'greatGrandchild' } as const
const ANCESTORS = { 1: 'parent', 2: 'grandparent', 3: 'greatGrandparent' } as const

/** What somebody that many generations below is called, as a key of the catalogs. */
export type DescendantWord = (typeof DESCENDANTS)[DescendantSteps]

export function descendantWord(steps: DescendantSteps): DescendantWord {
  return DESCENDANTS[steps]
}

/** "Are you a child of …?": the question of a link for a descendant. It never says "son" or "daughter". */
export function descendantQuestionKey(steps: DescendantSteps): string {
  return `who.invitedDescendant.title.${DESCENDANTS[steps]}`
}

/**
 * "She is my grandmother": what somebody who is not in the tree says of a person who is.
 * The gender is the one of that person, and both words are said when the tree does not know it.
 */
export function ancestorAnswerKey(steps: DescendantSteps, gender: Gender): string {
  return `who.outsider.is.${ANCESTORS[steps]}.${gender}`
}

/** "A grandchild": whom the page of a person offers to invite. */
export function invitedDescendantKey(steps: DescendantSteps): string {
  return `person.inviteDescendant.${DESCENDANTS[steps]}`
}
