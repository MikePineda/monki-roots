import {
  GRANDPARENT_BRANCH_NAMES,
  isPlaceOutside,
  personIndex,
  surnameThread,
  surnameThreadsOfGrandparents,
  type GrandparentBranch,
  type SurnameThread,
  type SurnameThreadEnd,
} from '@monkiroots/shared'
import type { AnnotatedTree } from '../tree/annotated_tree'
import type { PersonRef } from '../tree/person_ref'
import type { DeceasedYear } from './deceased_year'
import { missingSurname, type MissingSurname } from './missing_surname'
import { shownPersonRef } from './shown_person_ref'
import { surnamePerson, type SurnamePerson } from './surname_person'

/** Whose surname it is: the viewer's own, or one of the grandparents'. */
export type ThreadOwner = 'viewer' | GrandparentBranch

/** Why a surname goes no farther. */
export interface ThreadStop {
  reason: SurnameThreadEnd['reason'] | 'living_father'
  /** `null` when nobody recorded him, or the link to him was cut. */
  father: PersonRef | null
  /** The one that the father carried instead. */
  surname: string | null
}

export interface SurnameThreadView {
  owner: ThreadOwner
  surname: string | null
  /** Why there is no surname, and so no thread. */
  missing: MissingSurname | null
  /** Spellings met on the way up, the first one included. */
  spellings: string[]
  /** From the owner up, father to father. Empty without a surname. */
  steps: SurnamePerson[]
  /** Of the farthest one with a recorded year, never of somebody living. */
  earliestYear: DeceasedYear | null
  /** `false` when persons without a year come after that one. */
  isLastDated: boolean
  stop: ThreadStop | null
}

/** The viewer's own surname and one for each grandparent, the longest first and the unknown last. */
export function surnameThreads(tree: AnnotatedTree, viewerId: string): SurnameThreadView[] {
  const { graph } = tree
  const ofGrandparents = surnameThreadsOfGrandparents(graph, viewerId)
  const views = [
    view(tree, 'viewer', viewerId, surnameThread(graph, viewerId)),
    ...GRANDPARENT_BRANCH_NAMES.map((branch) => {
      const { grandparentId, thread } = ofGrandparents[branch]
      const isOutside = isPlaceOutside(graph, personIndex(graph, viewerId), WAY_TO[branch])
      return view(tree, branch, grandparentId, thread, isOutside)
    }),
  ]
  // The sort is stable: among equals the viewer, and then the usual order.
  return views.sort((a, b) => b.steps.length - a.steps.length)
}

/** From the viewer up to each grandparent. */
const WAY_TO = {
  fathersFather: ['father', 'father'],
  fathersMother: ['father', 'mother'],
  mothersFather: ['mother', 'father'],
  mothersMother: ['mother', 'mother'],
} as const

function view(
  tree: AnnotatedTree,
  owner: ThreadOwner,
  personId: string | null,
  thread: SurnameThread | null,
  /** The place of that grandparent is not one the tree could fill: nobody forgot them. */
  isOutside = false
): SurnameThreadView {
  if (thread === null) {
    const person = personId === null ? null : refTo(tree, personId)
    const missing = isOutside ? 'outside' : missingSurname(person)
    return {
      ...{ owner, surname: null, missing, spellings: [], steps: [] },
      ...{ earliestYear: null, isLastDated: false, stop: null },
    }
  }
  const steps = thread.steps.map((step) => surnamePerson(tree, step.personId, step.generation))
  const earliestDated = steps.filter(({ year }) => year !== null).at(-1)
  return {
    ...{ owner, surname: thread.surname, missing: null, spellings: thread.spellings, steps },
    earliestYear: earliestDated?.year ?? null,
    isLastDated: earliestDated !== undefined && earliestDated === steps.at(-1),
    stop: stopAt(tree, thread.end),
  }
}

function stopAt(tree: AnnotatedTree, end: SurnameThreadEnd): ThreadStop {
  const father = 'fatherId' in end ? refTo(tree, end.fatherId) : null
  // The server may hide his surname, which is not the same as nobody writing it down.
  const isHidden = end.reason === 'father_without_surname' && father?.living === true
  return {
    reason: isHidden ? 'living_father' : end.reason,
    father,
    surname: 'surname' in end ? end.surname : null,
  }
}

function refTo({ graph }: AnnotatedTree, personId: string): PersonRef {
  return shownPersonRef(graph.persons[personIndex(graph, personId)])
}
