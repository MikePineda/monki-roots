import type { BaseCommand } from '@adonisjs/core/ace'
import type { PlaceReport } from '#domain/tree_import/place_report'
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
  const line = (counts: Record<string, number>) =>
    Object.entries(counts)
      .map(([name, count]) => `${name} ${count}`)
      .join(', ')
  command.logger.info(`places: ${report.total} (${report.withCountry} with a country)`)
  command.logger.info(`places by precision: ${line(report.byPrecision)}`)
  command.logger.info(`places by match: ${line(report.byMatch)}`)
  for (const { ending, places } of report.unmatchedEndings) {
    command.logger.info(`unmatched ending: ${ending} (${places} places)`)
  }
}
