import type { Gender, ParentLineage, ParentRole } from './tree_graph.ts'
import type { PlacePrecision } from '../places/place_precision.ts'

/** The codes of a snapshot are positions in these lists: only ever append to them. */
export const GENDERS: readonly Gender[] = ['male', 'female', 'unknown']
export const ROLES: readonly ParentRole[] = ['father', 'mother', 'unknown']
export const LINEAGES: readonly ParentLineage[] = ['biological', 'adoptive', 'step', 'unknown']
export const PRECISIONS: readonly PlacePrecision[] = [
  'point',
  'locality',
  'region',
  'country',
  'unknown',
]
