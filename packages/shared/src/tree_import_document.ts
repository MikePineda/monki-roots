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
  /** Only their number is read. Missing when nobody collected them. */
  sources?: ImportSource[]
}

export interface ImportSource {
  id?: string
  description?: string
  descriptionId?: string
}

/** A text the exporting service standardised. */
export interface ImportNormalizedText {
  lang?: string
  value: string
}

export interface ImportName {
  /** `http://gedcomx.org/BirthName`, `…/AlsoKnownAs`, `…/Nickname` or `…/MarriedName`. */
  type?: string
  /** The name to show when there are several. */
  preferred?: boolean
  nameForms: ImportNameForm[]
}

export interface ImportNameForm {
  lang?: string
  fullText?: string
  /** Types `http://gedcomx.org/Given` and `…/Surname` are read; `…/Prefix` and `…/Suffix` are not. */
  parts?: { type: string; value: string }[]
}

export interface ImportFact {
  /**
   * `http://gedcomx.org/Birth`, `…/Death`, `…/Marriage` and others. Titles of
   * nobility, occupations and the kinds that are only counted are told by the last
   * segment, whatever comes before it. Custom types start with `data:,`.
   */
  type: string
  /** The text of a title, an occupation and other facts that are no event. */
  value?: string
  /** The fact to use when there are several of its type. */
  primary?: boolean
  date?: { original?: string; formal?: string; normalized?: ImportNormalizedText[] }
  /**
   * `description` is `#` and the id of an entry of `places`, which is often not
   * there. The first of `normalized` tells the country better than `original`.
   */
  place?: { original?: string; description?: string; normalized?: ImportNormalizedText[] }
}

/**
 * `parent1` is the father and `parent2` the mother; either may be missing. Some couples come
 * the other way round: it is stored as it comes, and `buildTreeGraph` reads it by the gender.
 */
export interface ImportParents {
  child: ImportReference
  parent1?: ImportReference
  parent2?: ImportReference
}

/** The lineage facts have two spellings, by position and by role; both are read. */
export interface ImportChildAndParents extends ImportParents {
  id: string
  parent1Facts?: ImportLineageFact[]
  parent2Facts?: ImportLineageFact[]
  fatherFacts?: ImportLineageFact[]
  motherFacts?: ImportLineageFact[]
}

export interface ImportLineageFact {
  /** `http://gedcomx.org/BiologicalParent`, `…/AdoptiveParent`, `…/StepParent` and others. */
  type: string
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
