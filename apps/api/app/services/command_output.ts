import type { BaseCommand } from '@adonisjs/core/ace'
import type { CorrectionReport } from '#domain/place_corrections/correction_report'
import type { PlaceReport } from '#domain/tree_import/place_report'
import type { PersonDetailReport } from '#domain/tree_import/person_detail_report'
import { TreeOperationError } from '#domain/tree_operation_error'

/**
 * Runs the work of a command and reports a failure without its details: only
 * messages written for the owner are printed. Any other error may quote a tree,
 * so it shows its kind and where it happened, never its message.
 */
export async function reportingFailures(
  command: BaseCommand,
  work: () => Promise<void>
): Promise<void> {
  try {
    await work()
  } catch (error) {
    command.exitCode = 1
    if (error instanceof TreeOperationError) {
      command.logger.error(`${error.code}: ${error.message}`)
      return
    }
    const { name, code, stack } = error as { name?: string; code?: string; stack?: string }
    const frames = (stack ?? '').split('\n').filter((line) => /^\s+at /.test(line))
    command.logger.error([`Unexpected ${code ?? name ?? 'error'}`, ...frames].join('\n'))
  }
}

/** One line per kind of warning, e.g. `warning cycle_cut.back_edge: 2`. */
export function printWarningCounts(command: BaseCommand, counts: Record<string, number>): void {
  for (const [kind, count] of Object.entries(counts)) {
    command.logger.info(`warning ${kind}: ${count}`)
  }
}

/** Counts, then the endings that no table knows, e.g. `unmatched ending: Bramasol (3 places)`. */
export function printPlaceReport(command: BaseCommand, report: PlaceReport): void {
  command.logger.info(`places: ${report.total} (${report.withCountry} with a country)`)
  command.logger.info(`places by precision: ${countsLine(report.byPrecision)}`)
  command.logger.info(`places by match: ${countsLine(report.byMatch)}`)
  command.logger.info(`places too broad for one country: ${report.tooBroad}`)
  printEventsOutOfTheirTime(command, report)
  for (const { ending, places } of report.unmatchedEndings) {
    command.logger.info(`unmatched ending: ${ending} (${places} places)`)
  }
}

/** The app shows them as doubtful, without a country. */
export function printEventsOutOfTheirTime(
  command: BaseCommand,
  { eventsOutOfTheirTime }: Pick<PlaceReport, 'eventsOutOfTheirTime'>
): void {
  command.logger.info(`events out of the time of their country: ${eventsOutOfTheirTime}`)
}

/** Counts only: a place tells where a family is from. */
export function printCorrectionReport(command: BaseCommand, report: CorrectionReport): void {
  command.logger.info(`places matched: ${report.matchedPlaces}`)
  command.logger.info(`events corrected: ${countsLine(report.events)}`)
  command.logger.info(`corrections that match no place: ${report.withoutPlace}`)
  command.logger.info(`corrections without an event in their centuries: ${report.withoutEvents}`)
  command.logger.info(`corrections to a land before its time: ${report.outOfTheirTime}`)
}

/** Counts only, e.g. `dropped facts: LifeSketch 2, custom 1`. */
export function printPersonDetailReport(command: BaseCommand, report: PersonDetailReport): void {
  const { withTitle, withOccupation, withOtherNames, droppedFacts } = report
  command.logger.info(`persons with a title: ${withTitle}`)
  command.logger.info(`persons with an occupation: ${withOccupation}`)
  command.logger.info(`persons with other names: ${withOtherNames}`)
  if (Object.keys(droppedFacts).length > 0) {
    command.logger.info(`dropped facts: ${countsLine(droppedFacts)}`)
  }
}

export function warnIfIncomplete(command: BaseCommand, isComplete: boolean): void {
  if (isComplete) return
  command.logger.warning('The file says that it is not complete: ancestors may be missing')
}

function countsLine(counts: Record<string, number>): string {
  return Object.entries(counts)
    .map(([name, count]) => `${name} ${count}`)
    .join(', ')
}
