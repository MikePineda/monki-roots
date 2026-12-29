import {
  lineCode,
  type DescendantLine,
  type DescendantSteps,
  type LineStep,
} from '../tree/descendant_line'

const DESCENDANTS = { 1: 'child', 2: 'grandchild', 3: 'greatGrandchild' } as const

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
 * "She is my grandmother, my mother's mother": what somebody who is not in the tree says
 * of a person who is, with every step of the way named. One sentence for each line.
 */
export function lineAnswerKey(line: DescendantLine): string {
  return `who.outsider.is.${lineCode(line)}`
}

/**
 * "According to the link, he is your mother's father": what a link says of the way up, put
 * before its reader so that "It's me" answers all of it and not the distance alone.
 */
export function invitedLineKey(line: DescendantLine): string {
  return `who.invitedDescendant.said.${lineCode(line)}`
}

/** "A grandchild": whom the page of a person offers to invite. */
export function invitedDescendantKey(steps: DescendantSteps): string {
  return `person.inviteDescendant.${DESCENDANTS[steps]}`
}

/**
 * "Through their mother": what the sender of an invitation says of each relative between
 * its reader and the person of the page, and the question that asks it. The first is a
 * parent of the reader, the second a grandparent.
 */
export function throughKey(at: 0 | 1, word: LineStep | 'label'): string {
  return `person.inviteDescendant.through.${at === 0 ? 'parent' : 'grandparent'}.${word}`
}

/**
 * "Their grandmother": what the person of the page is to the reader of an invitation,
 * which its sender says where the tree does not know whether they are a woman or a man.
 */
export function ancestorRoleKey(steps: DescendantSteps, step: LineStep): string {
  return `person.inviteDescendant.is.${DESCENDANTS[steps]}.${step}`
}
