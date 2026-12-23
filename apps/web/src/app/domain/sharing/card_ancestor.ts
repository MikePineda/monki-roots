import { personIndex, type EstimatedYear, type KinshipLocale } from '@monkiroots/shared'
import { ancestorKinship } from '../tree/ancestor_kinship'
import type { AnnotatedTree } from '../tree/annotated_tree'
import { personBrief } from '../tree/person_brief'
import type { ViewerPerspective } from '../tree/viewer_perspective'
import { cardCast } from './card_cast'

/** What a card may tell of one ancestor who died. */
export interface CardAncestor {
  name: string
  /** By the shortest path. */
  generations: number
  kinship: Record<KinshipLocale, string>
  birth: EstimatedYear | null
  death: EstimatedYear | null
  /** Known, or worked out from relatives who died too. */
  year: EstimatedYear | null
  /** Of birth, when nobody doubts it. */
  countryCode: string | null
  /** How many ways lead from the viewer to them. */
  paths: bigint
  isLegendary: boolean
}

/** `null` for anybody else: the living, the viewer, other relatives, and whoever has no name. */
export function cardAncestor(
  tree: AnnotatedTree,
  viewer: ViewerPerspective,
  personId: string
): CardAncestor | null {
  const { graph } = tree
  const row = personIndex(graph, personId)
  const kinship = viewer.kinshipOf(row)
  const person = cardCast(graph, viewer, [personId]).people.get(personId)
  if (kinship.kind !== 'ancestor' || person?.as !== 'named') return null
  const { birth, death, year, reliability } = personBrief(tree, row)
  const { gender, birth: born } = graph.persons[row]
  const place = graph.placesById.get(born?.placeId ?? '')
  return {
    name: person.name,
    generations: kinship.generations,
    kinship: ancestorKinship(kinship.generations, gender),
    ...{ birth, death, year },
    countryCode: place && !place.approximate ? place.countryCode : null,
    paths: viewer.pathsTo(personId),
    isLegendary: reliability === 'legendary',
  }
}
