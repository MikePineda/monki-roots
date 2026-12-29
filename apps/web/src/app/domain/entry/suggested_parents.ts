import type { DescendantLine, DescendantSteps } from '../tree/descendant_line'
import type { DescendantViewer } from '../tree/descendant_viewer'
import type { ParentSuggestion } from '../visitor/parent_suggestions'

/** The question over some suggestions: a key under `entry.name.are`. */
export type ParentsQuestion = 'couples' | 'father' | 'mother' | 'parent' | 'grandparents'

export interface ParentsGroup {
  question: ParentsQuestion
  suggestions: ParentSuggestion[]
}

/**
 * The suggestions under the questions that ask about them, in the order they came: the
 * couples, those who are one parent, the grandparents. What a later page adds goes at the end.
 */
export function parentsGroups(suggestions: readonly ParentSuggestion[]): ParentsGroup[] {
  const of = (...kinds: ParentSuggestion['kind'][]) =>
    suggestions.filter(({ kind }) => kinds.includes(kind))
  const alone = of('father', 'mother', 'parent')
  const [first] = alone
  const isSame = alone.every(({ kind }) => kind === first.kind)
  const groups: ParentsGroup[] = [
    { question: 'couples', suggestions: of('couple') },
    {
      question: isSame ? ((first?.kind ?? 'parent') as ParentsQuestion) : 'parent',
      suggestions: alone,
    },
    { question: 'grandparents', suggestions: of('grandparents') },
  ]
  return groups.filter((group) => group.suggestions.length > 0)
}

/** What pressing a suggestion leads to. */
export type SuggestionPressed =
  /** Nothing is left to ask: who they chose is shown before it counts. */
  | { kind: 'whole'; viewer: DescendantViewer }
  /**
   * What the person is to the visitor is still to be asked, among these distances.
   * `partnerId` is whoever was pressed together with them, which is not asked again.
   */
  | { kind: 'asked'; personId: string; steps: readonly DescendantSteps[]; partnerId: string | null }

export function suggestionPressed(suggestion: ParentSuggestion): SuggestionPressed {
  const { viewer, asks, parentOrGrandparent, person, partner, kind } = suggestion
  if (viewer !== null) return { kind: 'whole', viewer }
  const steps: readonly DescendantSteps[] =
    parentOrGrandparent !== null ? [1, 2] : [asks?.steps ?? 1]
  // "Of them", said the question: only through which child of theirs is not known.
  const together = kind === 'grandparents' ? (partner?.id ?? null) : null
  return { kind: 'asked', personId: person.id, steps, partnerId: together }
}

/** What the last person of a line is called: a key under `entry.kin`, such as `grandmother`. */
export type Kin =
  'mother' | 'father' | 'grandmother' | 'grandfather' | 'greatGrandmother' | 'greatGrandfather'

const KIN: Record<DescendantSteps, readonly [mother: Kin, father: Kin]> = {
  1: ['mother', 'father'],
  2: ['grandmother', 'grandfather'],
  3: ['greatGrandmother', 'greatGrandfather'],
}

export function kinOf(steps: DescendantSteps, end: 'mother' | 'father'): Kin {
  return KIN[steps][end === 'mother' ? 0 : 1]
}

/** What whoever had a child with the last person of a line is to the visitor. */
export function otherKinOf(line: DescendantLine): Kin {
  return kinOf(line.length as DescendantSteps, line.at(-1) === 'mother' ? 'father' : 'mother')
}
