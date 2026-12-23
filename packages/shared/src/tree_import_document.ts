/**
 * The export document the API imports: GEDCOM X records plus the order in
 * which they were collected. An export without the details pass has only
 * `persons` and `preferredParents`, and no facts or name parts.
 */
export interface TreeImportDocument {
  format: 'gedcomx-fs-export'
  version: 1
  exportedAt: string
  rootPersonId: string
  /** False when the export stopped before reaching every ancestor. */
  complete: boolean
  persons: ImportPerson[]
  preferredParents: ImportParents[]
  /** Every known set of parents, the preferred ones included. */
  childAndParentsRelationships?: ImportChildAndParents[]
  relationships?: ImportRelationship[]
  places?: ImportPlace[]
  meta: ImportMeta
}

export interface ImportReference {
  resourceId: string
}

export interface ImportPerson {
  id: string
  living: boolean
  /** `http://gedcomx.org/Male`, `…/Female` or `…/Unknown`. */
  gender?: { type: string }
  names?: ImportName[]
  facts?: ImportFact[]
  display?: { name?: string; lifespan?: string }
}

export interface ImportName {
  nameForms: ImportNameForm[]
}

export interface ImportNameForm {
  fullText?: string
  /** Types `http://gedcomx.org/Given` and `…/Surname`. */
  parts?: { type: string; value: string }[]
}

export interface ImportFact {
  /** `http://gedcomx.org/Birth`, `…/Death`, `…/Marriage` and others. */
  type: string
  date?: { original?: string; formal?: string }
  /** `description` is `#` and the id of an entry of `places`. */
  place?: { original?: string; description?: string }
}

/** `parent1` is the father and `parent2` the mother; either may be missing. */
export interface ImportParents {
  child: ImportReference
  parent1?: ImportReference
  parent2?: ImportReference
}

export interface ImportChildAndParents extends ImportParents {
  id: string
}

export interface ImportRelationship {
  id: string
  /** `http://gedcomx.org/Couple`. */
  type: string
  person1: ImportReference
  person2: ImportReference
  facts?: ImportFact[]
}

export interface ImportPlace {
  id: string
  latitude?: number
  longitude?: number
  names?: { value: string }[]
}

export interface ImportMeta {
  ancestorCount: number
  personCount: number
  deepestGeneration: number
  /** Whether facts, places, partners and siblings were collected. */
  detailsPass: boolean
  /** Ids that could not be read. */
  skipped: string[]
  /** Persons still waiting when the export stopped. */
  queuedLeft: number
}
