import { entryLinkPath } from '../invitation/entry_link'

/**
 * The questions of a first visit by a link, one on screen at a time, as the address has the
 * one that is open (`?step=name`). It says which question it is and never what was answered.
 */
export const ENTRY_STEPS = [
  'side',
  'name',
  'confirm',
  'people',
  'kinship',
  'through',
  'partner',
  'words',
  'result',
] as const

export type EntryStep = (typeof ENTRY_STEPS)[number]

/** The key of the query. */
export const STEP_KEY = 'step'

/** What was answered so far, which a page keeps in its memory and a reload forgets. */
export interface EntryProgress {
  hasSide: boolean
  hasName: boolean
  /** Whom the visitor pressed among the suggestions. */
  hasPending: boolean
  /** The person whose kinship is asked. */
  hasPerson: boolean
  /** What that person is, without through whom. */
  hasRole: boolean
  /** The whole way up to them. */
  hasLine: boolean
  /** The visitor is telling in their own words. */
  tells: boolean
  hasEnded: boolean
}

/**
 * The question to show for the one an address asks for: that one while everything it needs
 * was answered, else the first that was not. After a reload that is the first of all.
 */
export function entryStep(asked: unknown, progress: EntryProgress): EntryStep {
  const step = ENTRY_STEPS.find((known) => known === asked) ?? 'side'
  if (step === 'side' || !progress.hasSide) return 'side'
  if (step === 'name' || !progress.hasName) return 'name'
  const isReady: Record<Exclude<EntryStep, 'side' | 'name'>, boolean> = {
    confirm: progress.hasPending,
    people: true,
    kinship: progress.hasPerson,
    through: progress.hasPerson && progress.hasRole,
    partner: progress.hasPerson && progress.hasLine,
    words: progress.tells,
    result: progress.hasEnded,
  }
  return isReady[step] ? step : 'name'
}

/** The address of one question. The first one is where an answer is corrected. */
export function entryStepPath(slug: string, step: EntryStep): string {
  return `${entryLinkPath(slug)}?${STEP_KEY}=${step}`
}
