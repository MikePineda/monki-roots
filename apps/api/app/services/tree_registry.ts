import hash from '@adonisjs/core/services/hash'
import db from '@adonisjs/lucid/services/db'
import Tree from '#models/tree'
import type { LivingDecisions } from '#domain/living_portraits'
import { normalizePassphrase, requireStrongPassphrase } from '#domain/passphrase'
import { requireTreeDetails } from '#domain/tree_details'
import type { TreeDetails } from '#domain/tree_details'
import { TreeOperationError } from '#domain/tree_operation_error'
import { newPassphraseGeneration } from '#services/passphrase_generation'

export interface TreeListEntry extends LivingDecisions {
  slug: string
  name: string
  personCount: number | null
  version: number | null
  /** When the served snapshot was made. */
  snapshotAt: string | null
  /** The `PARSER_VERSION` that read the import behind it. */
  parserVersion: number | null
  portraitCount: number
  /** How many corrections of places the owner loaded. */
  correctionCount: number
}

/** The trees of this instance and the passphrase of each. */
export class TreeRegistry {
  /** Fails early, before the owner types a passphrase. */
  async assertAvailable(details: TreeDetails): Promise<TreeDetails> {
    const checked = requireTreeDetails(details)
    if (await Tree.findBy('slug', checked.slug)) {
      throw new TreeOperationError('E_TREE_EXISTS', 'There is a tree with that slug already')
    }
    return checked
  }

  async create(details: TreeDetails, passphrase: string): Promise<Tree> {
    const checked = await this.assertAvailable(details)
    const passphraseHash = await hash.make(requireStrongPassphrase(passphrase))
    const { id } = await Tree.create({
      ...checked,
      passphraseHash,
      passphraseGeneration: newPassphraseGeneration(),
    })
    // Again from the database, which fills in the defaults.
    return Tree.findOrFail(id)
  }

  async require(slug: string): Promise<Tree> {
    const tree = await Tree.findBy('slug', slug)
    if (tree === null) throw new TreeOperationError('E_UNKNOWN_TREE', 'There is no such tree')
    return tree
  }

  /** The new generation locks every device that used the old passphrase. */
  async changePassphrase(slug: string, passphrase: string): Promise<Tree> {
    const tree = await this.require(slug)
    tree.passphraseHash = await hash.make(requireStrongPassphrase(passphrase))
    tree.passphraseVersion += 1
    tree.passphraseGeneration = newPassphraseGeneration()
    return tree.save()
  }

  verifyPassphrase(tree: Tree, passphrase: string): Promise<boolean> {
    return hash.verify(tree.passphraseHash, normalizePassphrase(passphrase))
  }

  async list(): Promise<TreeListEntry[]> {
    const rows = await db
      .from('trees')
      .leftJoin('snapshots', 'snapshots.id', 'trees.current_snapshot_id')
      .leftJoin('imports', 'imports.id', 'snapshots.import_id')
      .orderBy('trees.slug')
      .select('trees.slug', 'trees.name', 'snapshots.version')
      .select({ personCount: 'snapshots.person_count', snapshotAt: 'snapshots.created_at' })
      .select({ livingPolicy: 'trees.living_policy', snapshotPolicy: 'snapshots.living_policy' })
      .select({ livingPortraitsShown: 'trees.living_portraits_shown' })
      .select({ parserVersion: 'imports.parser_version' })
      .select(
        db
          .from('portraits')
          .whereColumn('portraits.tree_id', 'trees.id')
          .count('*')
          .as('portraitCount'),
        db
          .from('place_corrections')
          .whereColumn('place_corrections.tree_id', 'trees.id')
          .count('*')
          .as('correctionCount')
      )
    // SQLite has no booleans.
    return rows.map((row) => ({ ...row, livingPortraitsShown: Boolean(row.livingPortraitsShown) }))
  }
}
