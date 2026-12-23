import { decodeSnapshot, SNAPSHOT_VERSION } from '@monkiroots/shared'
import type { TreeData, TreeSnapshot } from '@monkiroots/shared'
import { TreeOperationError } from '#domain/tree_operation_error'
import { locatedPlace } from '#domain/tree_import/located_place'
import { assertPersonLimit } from '#domain/tree_import/person_limit'
import { isTreePackShape } from '#domain/tree_import/tree_pack_shape'
import { DEFAULT_PARSE_LIMITS } from '#domain/tree_import/tree_source_parser'
import type { ParsedTreeSource, TreeSourceParser } from '#domain/tree_import/tree_source_parser'
import { asList, asRecord } from '#domain/tree_import/untrusted_value'

/** Reads a tree pack: an unredacted `TreeSnapshot`. */
export class TreePackParser implements TreeSourceParser {
  accepts(document: unknown): boolean {
    const record = asRecord(document)
    return record !== null && 'v' in record
  }

  parse(document: unknown, limits = DEFAULT_PARSE_LIMITS): ParsedTreeSource {
    if (asRecord(document)?.v !== SNAPSHOT_VERSION) {
      throw new TreeOperationError(
        'E_UNSUPPORTED_DOCUMENT_VERSION',
        `This build reads version ${SNAPSHOT_VERSION} of the tree pack only`
      )
    }
    assertPersonLimit(asList(asRecord(asRecord(document)?.persons)?.id).length, limits)
    if (!isTreePackShape(document)) {
      throw new TreeOperationError('E_INVALID_TREE_PACK', 'The tree pack is damaged')
    }
    const pack = document as TreeSnapshot
    return {
      format: 'tree_pack',
      tree: withLocatedPlaces(pack),
      exportedAt: pack.generatedAt,
      skipped: {},
      droppedFacts: {},
      isComplete: true,
    }
  }
}

/** A pack made before places had a precision has no countries either. */
function withLocatedPlaces(pack: TreeSnapshot): TreeData {
  const tree = decodeSnapshot(pack)
  return pack.places.precision === undefined
    ? { ...tree, places: tree.places.map(locatedPlace) }
    : tree
}
