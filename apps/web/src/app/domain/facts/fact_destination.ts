import type { FactPerson, GrandparentBranch } from '@monkiroots/shared'
import { personPath } from '../address/person_path'
import {
  fanPath,
  LINE_ENDS_PATH,
  MAP_PATH,
  SEARCH_PATH,
  COMMON_SURNAMES_PATH,
  treePath,
} from '../address/tree_path'
import { fanQuery, readFanAddress, type FanColour, type FanQuery } from '../fan/fan_address'
import type { NestedPhrase } from '../phrase'
import { threadQuery, type ThreadQuery } from '../thread/thread_address'
import { THREAD_PATH } from '../thread/thread_path'

/** The page that explains a fact, and what its link says. */
export interface FactDestination {
  label: NestedPhrase
  path: string
  query: FanQuery | ThreadQuery | null
  /** Typed into the search. It travels beside the address, never in it. */
  searchText: string | null
}

const to = (
  label: string,
  path: string,
  rest: { params?: Record<string, string> } & Partial<FactDestination> = {}
): FactDestination => {
  const { params = {}, query = null, searchText = null } = rest
  return { label: { key: `facts.see.${label}`, params }, path, query, searchText }
}

export function toPerson(slug: string, { id, name }: FactPerson): FactDestination {
  // A fact is about somebody the tree has; whoever exists on a device only has no page to go to.
  return to('person', personPath(slug, id) ?? treePath(slug), { params: { name } })
}

/** Without a grandparent, the thread that goes back the farthest. */
export function toThread(slug: string, grandparent: GrandparentBranch | null): FactDestination {
  return to(grandparent ? 'thread' : 'longestThread', `${treePath(slug)}/${THREAD_PATH}`, {
    query: threadQuery({ grandparent, ranking: 'total', line: 0, whole: false }),
  })
}

export function toFan(
  slug: string,
  colour: Extract<FanColour, 'grandparent' | 'century'>
): FactDestination {
  const label = { grandparent: 'fan', century: 'centuries' }[colour]
  return to(label, fanPath(slug), {
    query: fanQuery({ ...readFanAddress({}), colour }),
  })
}

export function toSearch(slug: string, text: string): FactDestination {
  return to('name', `${treePath(slug)}/${SEARCH_PATH}`, { params: { text }, searchText: text })
}

/** The list of every surname, looking for one. */
export function toSurname(slug: string, surname: string): FactDestination {
  return to('surname', `${treePath(slug)}/${COMMON_SURNAMES_PATH}`, {
    ...{ params: { text: surname }, searchText: surname },
  })
}

export function toMap(slug: string): FactDestination {
  return to('map', `${treePath(slug)}/${MAP_PATH}`)
}

export function toLineEnds(slug: string): FactDestination {
  return to('lineEnds', `${treePath(slug)}/${LINE_ENDS_PATH}`)
}
