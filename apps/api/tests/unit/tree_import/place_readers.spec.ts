import { readdirSync, readFileSync } from 'node:fs'
import { join, sep } from 'node:path'
import { test } from '@japa/runner'
import { readsCorrections, readsPlaces } from '@monkiroots/shared/testing'

const root = join(import.meta.dirname, '../../..')

/**
 * Those that build or check the places of an import, count them all in its report, or look
 * for the two texts of a place that a correction names.
 */
const READERS = [
  'app/domain/place_corrections/correct_places.ts',
  'app/domain/place_corrections/correction_report.ts',
  'app/domain/tree_import/build_import.ts',
  'app/domain/tree_import/export_document_parser.ts',
  'app/domain/tree_import/place_report.ts',
  'app/domain/tree_import/tree_pack_parser.ts',
  'app/domain/tree_import/tree_pack_shape.ts',
]
/** Their `places` is the report, which has counts and no place. */
const REPORTERS = [
  'app/services/tree_importer.ts',
  'app/services/tree_pack_writer.ts',
  'commands/tree_import.ts',
  'commands/tree_pack.ts',
]

/** The one that marks an event with what the owner says, and the one that counts the marks. */
const CORRECTORS = [
  'app/domain/place_corrections/correct_places.ts',
  'app/domain/place_corrections/correction_report.ts',
]

function filesThat(doIt: (source: string) => boolean): string[] {
  return ['app', 'commands', 'start', 'providers']
    .flatMap((folder) =>
      readdirSync(join(root, folder), { recursive: true, encoding: 'utf8' }).map((path) =>
        [folder, ...path.split(sep)].join('/')
      )
    )
    .filter((path) => path.endsWith('.ts') && doIt(readFileSync(join(root, path), 'utf8')))
}

test.group('Place readers', () => {
  test('test_the_api_takes_the_place_of_an_event_from_the_core', ({ assert }) => {
    // Whoever else is here skips the rule of the places out of their time: ask `eventPlace`.
    assert.sameMembers(filesThat(readsPlaces), [...READERS, ...REPORTERS])
  })

  test('test_the_api_leaves_what_the_owner_says_of_an_event_to_the_core', ({ assert }) => {
    // Whoever else is here weighs a correction on its own: ask `eventPlace`.
    assert.sameMembers(filesThat(readsCorrections), CORRECTORS)
  })
})
