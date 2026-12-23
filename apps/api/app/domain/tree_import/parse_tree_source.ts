import { TreeOperationError } from '#domain/tree_operation_error'
import { ExportDocumentParser } from '#domain/tree_import/export_document_parser'
import { TreePackParser } from '#domain/tree_import/tree_pack_parser'
import type {
  ParsedTreeSource,
  ParseLimits,
  TreeSourceParser,
} from '#domain/tree_import/tree_source_parser'

const PARSERS: readonly TreeSourceParser[] = [new ExportDocumentParser(), new TreePackParser()]

/** Reads any supported file with the parser that recognises it. */
export function parseTreeSource(document: unknown, limits?: ParseLimits): ParsedTreeSource {
  const parser = PARSERS.find((candidate) => candidate.accepts(document))
  if (parser === undefined) {
    throw new TreeOperationError(
      'E_UNKNOWN_DOCUMENT',
      'The file is neither a tree export document nor a tree pack'
    )
  }
  return parser.parse(document, limits)
}
