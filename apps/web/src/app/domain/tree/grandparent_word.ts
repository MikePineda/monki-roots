import type { Gender, GrandparentBranch } from '@monkiroots/shared'

/** The same side of the family, with the other word. */
const OTHER_WORD: Record<GrandparentBranch, GrandparentBranch> = {
  fathersFather: 'fathersMother',
  fathersMother: 'fathersFather',
  mothersFather: 'mothersMother',
  mothersMother: 'mothersFather',
}

/**
 * Which of the four texts of a catalog names the grandparent of a branch. The word follows
 * the gender of the person and the branch only says the side: when both parents of somebody
 * have the same gender, one of them is in the place of the other word.
 */
export function grandparentWord(branch: GrandparentBranch, gender: Gender): GrandparentBranch {
  if (gender === 'unknown') return branch
  const isWomansWord = branch === 'fathersMother' || branch === 'mothersMother'
  return isWomansWord === (gender === 'female') ? branch : OTHER_WORD[branch]
}
