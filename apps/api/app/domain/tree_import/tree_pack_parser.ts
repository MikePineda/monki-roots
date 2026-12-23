import { decodeSnapshot, SNAPSHOT_VERSION } from '@monkiroots/shared'
import type { TreeSnapshot } from '@monkiroots/shared'
import { TreeOperationError } from '#domain/tree_operation_error'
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
      tree: decodeSnapshot(pack),
      exportedAt: pack.generatedAt,
      skipped: {},
    }
  }
}
