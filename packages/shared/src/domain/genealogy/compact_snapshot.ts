export const COMPACT_SNAPSHOT_VERSION = 2

/**
 * A text of `strings`: 0 is the next one nobody has named yet, `n` the one at
 * `n - 1`, named before. Most texts are used once, so most references are 0.
 * The columns name them in the order of `decodeCompactSnapshot`.
 */
export type TextRef = number

/** The texts of a list of persons: how many each one has, and all of them in order. */
export interface CompactTexts {
  /** Rows since the owner of the text before: 0 is one more text of the same person. */
  gap: number[]
  text: TextRef[]
}

/** How `CompactEvents.formal` tells the formal date. */
export const FORMAL = { none: 0, exact: 1, about: 2, text: 3 } as const
/** How `CompactEvents.original` tells the written one. From `style` on it is a style of `written_date.ts`. */
export const ORIGINAL = { none: 0, text: 1, style: 2 } as const

/** Bits of `CompactSnapshot.persons.events`. */
export const HAS_BIRTH = 1
export const HAS_DEATH = 2

/** Every event: birth and death of each person in turn, then the marriages. */
export interface CompactEvents {
  /**
   * Of a death, the years since the birth of the same person. Of anything else,
   * and without that birth, the years since the last birth or marriage before it.
   */
  year: (number | null)[]
  /** 0 for none. */
  month: number[]
  /** 0 for none. */
  day: number[]
  formal: number[]
  original: number[]
  /** Of the dates that are told by a text, first the formal one and then the written one. */
  text: TextRef[]
  /**
   * 0 for none. Otherwise counted from the place after the last row named so far:
   * 1 is that one, `n + 1` the one `n` rows before it, `-n` the one `n` rows after it.
   */
  place: number[]
}

/**
 * What the owner of the tree said of the places of some events (`correctedCountry`). It came
 * later: a snapshot without it has none, and a reader from before ignores it. That is why
 * its texts are here and not in `strings`, where such a reader wants every text used.
 */
export interface CompactCorrections {
  /** Events since the one before, less one, in the order of `CompactEvents`. */
  gap: number[]
  /** Position in `countries`, or -1 for a place that cannot be believed. */
  country: number[]
  /** Each country once, in the order in which `country` names them. */
  countries: string[]
}

/**
 * The wire format since version 2: smaller than `TreeSnapshot` and the same tree.
 * `docs/CONTRACTS.md` explains every column.
 */
export interface CompactSnapshot {
  v: typeof COMPACT_SNAPSHOT_VERSION
  treeName: string
  rootPersonId: string
  generatedAt: string
  /** Every text once, in the order in which the columns name them. */
  strings: string[]
  persons: {
    id: string[]
    givenName: TextRef[]
    surname: TextRef[]
    /** The display names that are not the given name and the surname. */
    displayName: {
      /** Rows since the person before, less one. */
      gap: number[]
      /** 1 when `before` and `after` go around the usual name, 0 when `before` is the whole name. */
      around: (0 | 1)[]
      before: TextRef[]
      after: TextRef[]
    }
    gender: number[]
    living: (0 | 1)[]
    sourceCount: (number | null)[]
    titles: CompactTexts
    occupations: CompactTexts
    otherNames: CompactTexts
    /** `HAS_BIRTH` and `HAS_DEATH`, added. */
    events: number[]
  }
  /** Ids that links and couples name and `persons` lacks. They count as the rows after the last one. */
  outsiders: string[]
  links: {
    /** Rows since the child of the link before. */
    child: number[]
    /** Rows since the parent of the link before. */
    parent: number[]
    /** Role, lineage and whether it is preferred, in one number: `linkKind`. */
    kind: number[]
  }
  couples: {
    person1: number[]
    person2: number[]
    married: (0 | 1)[]
  }
  events: CompactEvents
  places: {
    name: TextRef[]
    /** -2 for the same text as `name`, -1 for `null`. */
    standardName: TextRef[]
    lat: (number | null)[]
    lng: (number | null)[]
    /** -1 for `null`. */
    countryCode: TextRef[]
    precision: number[]
    approximate: (0 | 1)[]
  }
  /** Absent when there is none. */
  corrections?: CompactCorrections
}

/** The display name of most persons. */
export function usualName(givenName: string, surname: string): string {
  return surname === '' || givenName === '' ? givenName + surname : `${givenName} ${surname}`
}
