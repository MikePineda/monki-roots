import {
  ancestorSurnames,
  canEndSurname,
  centuryOf,
  matchingSurnames,
  personIndex,
  surnameCarriers,
  type AncestorSurname,
  type AncestorSurnames,
  type GrandparentBranch,
} from '@monkiroots/shared'
import type { AnnotatedTree } from '../tree/annotated_tree'
import { foldName } from '../tree/folded_name'
import { recordedYearOfTheDeceased } from '../tree/person_year'
import { SURNAME_PAGE } from './surname_page_size'

export interface RankedSurname {
  /** The most frequent spelling. */
  surname: string
  /** Asks for its carriers. Never shown, and never in an address: it is the surname. */
  key: string
  ancestors: number
  nearestGeneration: number
  /** Grandparents through whom its nearest carriers are reached; none for a parent. */
  nearestBranches: GrandparentBranch[]
  /** Of the recorded years of the dead who carried it. */
  centuries: { from: number; to: number } | null
  /** Where most of them were born, as far as the tree is certain. */
  countryCode: string | null
  /** Its longest thread from father to child, in persons. */
  longestThread: number
}

export interface SurnameRanking {
  totals: AncestorSurnames['totals']
  /** The text that was looked for; `null` for all of them. It can be shorter than what was asked. */
  text: string | null
  /** Surnames in the whole list, or those that contain the text. */
  total: number
  /** Carriers of the most common one, whatever the text: the scale of the bars. */
  most: number
  rows: RankedSurname[]
}

/** `page` counts from 0; one past the end is empty. */
export function surnameRanking(
  tree: AnnotatedTree,
  viewerId: string,
  text: string | null,
  page: number
): SurnameRanking {
  const { graph } = tree
  const options = { limit: SURNAME_PAGE, offset: page * SURNAME_PAGE }
  const first = ancestorSurnames(graph, viewerId, { limit: 1 })
  const answer = { totals: first.totals, most: first.surnames.at(0)?.ancestors ?? 0 }
  const rows = (surnames: AncestorSurname[]) => surnames.map((one) => ranked(tree, viewerId, one))
  if (text === null) {
    const { surnames } = ancestorSurnames(graph, viewerId, options)
    return { ...answer, text, total: first.totals.distinct, rows: rows(surnames) }
  }
  // "Glim Tarn" is how the field of a person reads, and only "Glim" is in this list.
  const words = text.split(/\s+/).filter((word) => word !== '')
  for (let count = words.length; count > 0; count--) {
    // "de la" is not a shorter surname, it is half of the ones there are.
    if (count < words.length && !canEndSurname(foldName(words[count - 1]))) continue
    const shorter = words.slice(0, count).join(' ')
    const { total, surnames } = matchingSurnames(graph, viewerId, shorter, options)
    if (total > 0) return { ...answer, text: shorter, total, rows: rows(surnames) }
  }
  return { ...answer, text, total: 0, rows: [] }
}

function ranked(tree: AnnotatedTree, viewerId: string, one: AncestorSurname): RankedSurname {
  const { surname, key, ancestors, nearestGeneration, nearestBranches } = one
  return {
    ...{ surname, key, ancestors, nearestGeneration, nearestBranches },
    centuries: centuriesOf(tree, viewerId, one),
    countryCode: one.countries.at(0)?.countryCode ?? null,
    longestThread: one.longestThread.generations,
  }
}

/** The core counts the years of the living too, when the snapshot has them. */
function centuriesOf(
  { graph }: AnnotatedTree,
  viewerId: string,
  { key, ancestors }: AncestorSurname
): RankedSurname['centuries'] {
  const { carriers } = surnameCarriers(graph, viewerId, key, { limit: ancestors })!
  const centuries = carriers.flatMap(({ personId }) => {
    const year = recordedYearOfTheDeceased(graph.persons[personIndex(graph, personId)])
    return year === null ? [] : [centuryOf(year.year)]
  })
  if (centuries.length === 0) return null
  return centuries.reduce(
    ({ from, to }, century) => ({ from: Math.min(from, century), to: Math.max(to, century) }),
    { from: Infinity, to: -Infinity }
  )
}
