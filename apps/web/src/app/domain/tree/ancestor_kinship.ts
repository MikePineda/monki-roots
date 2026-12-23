import { kinshipLabel, type Gender, type Kinship, type KinshipLocale } from '@monkiroots/shared'

/** What an ancestor is called for being that many generations up; 0 is the viewer. */
export function ancestorKinship(generation: number, gender: Gender): Record<KinshipLocale, string> {
  const kinship: Kinship =
    generation === 0
      ? { kind: 'self' }
      : // The label uses neither the side nor the branches.
        { kind: 'ancestor', generations: generation, side: 'both', grandparentBranches: 0 }
  return { es: kinshipLabel(kinship, gender, 'es'), en: kinshipLabel(kinship, gender, 'en') }
}
