import { inject } from '@adonisjs/core'
import Snapshot from '#models/snapshot'
import type Tree from '#models/tree'
import { PersonRows } from '#domain/tree_questions/person_row'
import { ExploredTrees } from '#mcp/explored_trees'
import type { OpenTree } from '#mcp/open_tree'
import { ToolError } from '#mcp/tool_error'
import { ShownPortraits } from '#services/shown_portraits'

/** Opens what the app serves of a tree right now, for the tools. */
@inject()
export class TreeOpener {
  constructor(
    private readonly trees: ExploredTrees,
    private readonly portraits: ShownPortraits
  ) {}

  async open(tree: Tree): Promise<OpenTree> {
    const snapshot =
      tree.currentSnapshotId === null
        ? null
        : await Snapshot.query()
            .where('id', tree.currentSnapshotId)
            .where('tree_id', tree.id)
            .select('id', 'tree_id', 'version', 'living_policy', 'payload_sha256', 'created_at')
            .first()
    if (snapshot === null) {
      throw new ToolError('no_tree', 'Nothing has been imported into this tree yet.')
    }
    const explored = await this.trees.of(snapshot.id, tree.legendCutoffYear)
    return {
      ...{ name: tree.name, slug: tree.slug, explored },
      rows: new PersonRows(explored, tree.slug),
      snapshot: {
        version: snapshot.version,
        livingPolicy: snapshot.livingPolicy,
        madeAt: snapshot.createdAt.toUTC().toISO()!,
      },
      portraits: async () => {
        const shown = await this.portraits.list({ tree, snapshot })
        return new Set(shown.map(({ personId }) => personId))
      },
    }
  }
}
