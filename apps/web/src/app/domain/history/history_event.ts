/** The parts of the world the history catalog tells apart. */
export const HISTORY_REGIONS = [
  'world',
  'iberia',
  'americas',
  'europe',
  'mediterranean',
  'british_isles',
] as const

export type HistoryRegion = (typeof HISTORY_REGIONS)[number]

/** One entry of public/content/history: a fact everybody knows, to place a life in time. */
export interface HistoryEvent {
  id: string
  /** Signed: 44 BCE is -44. */
  year: number
  region: HistoryRegion
  title: string
}
