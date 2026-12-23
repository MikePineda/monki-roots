import { encodeSnapshot } from '@monkiroots/shared'
import type { TreeData, TreeSnapshot } from '@monkiroots/shared'
import { PARSER_VERSION } from '#domain/tree_import/parser_version'

/** An unredacted snapshot that says which parser read the export it was made from. */
export interface TreePack extends TreeSnapshot {
  parserVersion: number
}

export function encodeTreePack(tree: TreeData, exportedAt: string): TreePack {
  return { ...encodeSnapshot(tree, exportedAt), parserVersion: PARSER_VERSION }
}
