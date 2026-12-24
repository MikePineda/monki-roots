import type { Kinship } from '../genealogy/kinship.ts'
import { kinshipLabel } from '../genealogy/kinship_label.ts'
import type { KinshipLocale } from '../genealogy/kinship_label.ts'
import type { Gender } from '../genealogy/tree_graph.ts'

/** What an ancestor is called for being that many generations up; 0 is the viewer. */
export function ancestorKinship(generation: number, gender: Gender): Record<KinshipLocale, string> {
  const kinship: Kinship =
    generation === 0
      ? { kind: 'self' }
      : // The label uses neither the side nor the branches.
        { kind: 'ancestor', generations: generation, side: 'both', grandparentBranches: 0 }
  return { es: kinshipLabel(kinship, gender, 'es'), en: kinshipLabel(kinship, gender, 'en') }
}
