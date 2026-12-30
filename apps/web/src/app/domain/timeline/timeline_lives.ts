import {
  aliveInYear,
  ancestorGenerations,
  type EstimatedYear,
  GRANDPARENT_BRANCH,
  GRANDPARENT_BRANCH_NAMES,
  type GrandparentBranch,
  type GrandparentBranches,
  isRecorded,
  type KinshipLocale,
  type LifeSpan,
  lifeSpans,
  type LifeYears as SpanYears,
  lifeYearsOf,
  longestLines,
  type LongestLines,
  personIndex,
  yearsBetween,
} from '@monkiroots/shared'
import { ancestorKinship } from '../tree/ancestor_kinship'
import type { AnnotatedTree } from '../tree/annotated_tree'
import { personRef, type PersonRef } from '../tree/person_ref'
import { periodIndex, periodsBetween, periodYears, type Period } from './periods'
import { recordedAbout } from './recorded_about'
import { ALIVE_PAGE } from './timeline_page_size'

/** Persons of a line that are drawn, the viewer included. */
export const LONGEST_LIFE_LINE = 150

/** From when to when somebody lived, as far as the tree tells. */
export interface LifeYears {
  from: EstimatedYear
  /** `null` while living. */
  to: EstimatedYear | null
}

/** Ancestors by the grandparents they are reached through. Everybody counts once. */
export interface BranchCounts {
  /** Reached through this grandparent and no other. */
  only: Record<GrandparentBranch, number>
  /** Reached through more than one. */
  several: number
  /** The parents, who come before the grandparents. */
  parents: number
}

export interface TimelinePeriod extends Period, BranchCounts {
  /** Alive at some point of the period. */
  total: number
}

export interface TimelineSummary {
  /** From the first year of the earliest life; `null` when nothing places anybody in time. */
  range: { from: EstimatedYear; to: number } | null
  /** Ancestors without a year of their own or of their family. */
  undated: number
  /** Length of the periods. */
  periodYears: number
  /** Oldest first. */
  periods: TimelinePeriod[]
}

/** An ancestor who was alive in the year that was asked. */
export interface AliveView extends PersonRef {
  /** The nearest one, 1 for a parent. */
  generation: number
  /** By that generation: "8.º abuelo". */
  kinship: Record<KinshipLocale, string>
  life: LifeYears
  /** That year. An estimate when either end of the life is one. */
  age: { years: number; isEstimate: boolean }
  /** The grandparent they are reached through, when there is only one. */
  branch: GrandparentBranch | null
  legendary: boolean
}

export interface AlivePage extends BranchCounts {
  year: number
  /** Everybody alive that year, not only those of this page. */
  total: number
  /** Nearest generation first. */
  rows: AliveView[]
}

/** One step of a line, the viewer first. */
export interface LifeLinePerson extends PersonRef {
  generation: number
  /** What they are to the viewer by this line. */
  kinship: Record<KinshipLocale, string>
  /** `null` when nothing places them in time, or when they are living and the tree hides it. */
  life: LifeYears | null
  legendary: boolean
}

export interface LifeLine {
  /** At most `LONGEST_LIFE_LINE`. */
  persons: LifeLinePerson[]
  /** Persons in the whole line, the viewer included. */
  total: number
}

/** The lives of the ancestors of one viewer: worked out once, then asked in small questions. */
export class TimelineLives {
  readonly #rows: LifeSpan[]
  #lines: LongestLines | null = null
  /** The last year asked: its list is read page by page. */
  #alive: { year: number; rows: LifeSpan[]; counts: BranchCounts } | null = null

  /** Throws `UnknownPersonError`. `untilYear` is the present one: nothing here has a clock. */
  constructor(
    readonly tree: AnnotatedTree,
    readonly viewerId: string,
    readonly untilYear: number
  ) {
    const { graph } = tree
    this.#rows = lifeSpans(graph, viewerId, { untilYear }).map((row) =>
      this.#withDoubts(row, row.person)
    )
  }

  /** Whether any of the years is worked out and not recorded. */
  get hasEstimates(): boolean {
    return this.#rows.some((row) => row.fromIsEstimate || row.toIsEstimate)
  }

  summary(): TimelineSummary {
    const rows = this.#rows
    const { graph } = this.tree
    // Of the ancestors the tree has a record of: nobody else has a date that could be missing.
    const ancestors = [...ancestorGenerations(graph, this.viewerId).keys()].filter(
      (id) => id !== this.viewerId && isRecorded(graph, personIndex(graph, id))
    )
    const undated = ancestors.length - rows.length
    const first = rows.reduce<LifeSpan | null>(
      (earliest, row) => (earliest === null || row.from < earliest.from ? row : earliest),
      null
    )
    if (first === null) return { range: null, undated, periodYears: 0, periods: [] }

    const { untilYear } = this
    const years = periodYears(first.from, untilYear)
    const periods = periodsBetween(first.from, untilYear, years).map((period): TimelinePeriod => ({
      ...period,
      total: 0,
      ...noCounts(),
    }))
    for (const row of rows) {
      const last = periodIndex(first.from, row.to ?? untilYear, years)
      for (let at = periodIndex(first.from, row.from, years); at <= last; at++) {
        // A recorded death can be later than the present year.
        const period = periods.at(at)
        if (period === undefined) break
        period.total++
        count(period, row.branch)
      }
    }
    return {
      range: { from: startOf(first), to: untilYear },
      undated,
      periodYears: years,
      periods,
    }
  }

  /** `page` counts from 0; one past the end is empty. */
  aliveIn(year: number, page: number): AlivePage {
    if (this.#alive?.year !== year) {
      const rows = aliveInYear(this.#rows, year)
      const counts = noCounts()
      for (const { branch } of rows) count(counts, branch)
      this.#alive = { year, rows, counts }
    }
    const { rows, counts } = this.#alive
    const start = page * ALIVE_PAGE
    return {
      year,
      total: rows.length,
      ...counts,
      rows: rows.slice(start, start + ALIVE_PAGE).map((row) => this.#aliveView(row, year)),
    }
  }

  /** The longest line through a grandparent, as "the thread" takes it; `null` when there is none. */
  line(branch: GrandparentBranch): LifeLine | null {
    const { graph, legendCutoffYear } = this.tree
    this.#lines ??= longestLines(graph, this.viewerId, {
      ...{ ranking: 'total', limit: 1, cutoffYear: legendCutoffYear },
    })
    const [line] = this.#lines.byGrandparent[branch]
    if (line === undefined) return null
    const ids = line.personIds.slice(0, LONGEST_LIFE_LINE)
    const wanted = new Set(ids)
    const lives = new Map(
      this.#rows.filter((row) => wanted.has(row.person)).map((row) => [row.person, lifeOf(row)])
    )
    return {
      total: line.personIds.length,
      persons: ids.map((id, generation) => {
        const person = graph.persons[personIndex(graph, id)]
        return {
          ...personRef(person),
          generation,
          kinship: ancestorKinship(generation, person.gender),
          life: generation === 0 ? this.#viewerLife() : (lives.get(id) ?? null),
          legendary: this.#isLegendary(id),
        }
      }),
    }
  }

  #aliveView(row: LifeSpan, year: number): AliveView {
    const { graph } = this.tree
    const person = graph.persons[personIndex(graph, row.person)]
    return {
      ...personRef(person),
      generation: row.generation,
      kinship: ancestorKinship(row.generation, person.gender),
      life: lifeOf(row),
      age: {
        years: yearsBetween(row.from, year),
        isEstimate: row.fromIsEstimate || row.toIsEstimate,
      },
      branch: onlyBranch(row.branch),
      legendary: this.#isLegendary(row.person),
    }
  }

  /** The core leaves the viewer out of the rows. The same rules, for one person. */
  #viewerLife(): LifeYears | null {
    const { tree, viewerId, untilYear } = this
    const years = lifeYearsOf(tree.graph, viewerId, { untilYear })
    return years && lifeOf(this.#withDoubts(years, viewerId))
  }

  /** The core takes a recorded "about 1650" for exact. */
  #withDoubts<Years extends SpanYears>(years: Years, id: string): Years {
    const { graph } = this.tree
    const { birth, death } = graph.persons[personIndex(graph, id)]
    return {
      ...years,
      fromIsEstimate: years.fromIsEstimate || recordedAbout(birth),
      toIsEstimate: years.toIsEstimate || (years.to !== null && recordedAbout(death)),
    }
  }

  #isLegendary(id: string): boolean {
    return this.tree.reliability.get(id) === 'legendary'
  }
}

function lifeOf(row: SpanYears): LifeYears {
  return {
    from: startOf(row),
    to: row.to === null ? null : { year: row.to, isEstimate: row.toIsEstimate },
  }
}

function startOf({ from, fromIsEstimate }: SpanYears): EstimatedYear {
  return { year: from, isEstimate: fromIsEstimate }
}

function onlyBranch(branches: GrandparentBranches): GrandparentBranch | null {
  return GRANDPARENT_BRANCH_NAMES.find((name) => GRANDPARENT_BRANCH[name] === branches) ?? null
}

function noCounts(): BranchCounts {
  return {
    only: { fathersFather: 0, fathersMother: 0, mothersFather: 0, mothersMother: 0 },
    several: 0,
    parents: 0,
  }
}

function count(counts: BranchCounts, branches: GrandparentBranches): void {
  const only = onlyBranch(branches)
  if (only !== null) counts.only[only]++
  else if (branches === 0) counts.parents++
  else counts.several++
}
