import { inject } from '@adonisjs/core'
import hash from '@adonisjs/core/services/hash'
import db from '@adonisjs/lucid/services/db'
import type { TransactionClientContract } from '@adonisjs/lucid/types/database'
import Tree from '#models/tree'
import type { LivingDecisions } from '#domain/living_portraits'
import { normalizePassphrase, requireStrongPassphrase } from '#domain/passphrase'
import { requireTreeDetails } from '#domain/tree_details'
import type { TreeDetails } from '#domain/tree_details'
import { TreeOperationError } from '#domain/tree_operation_error'
import { Clock } from '#services/clock'
import { InvitationRegistry } from '#services/invitation_registry'
import { GrantRegistry } from '#services/oauth/grant_registry'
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
  assistantsAllowed: boolean
  /** Assistants connected right now. */
  assistantCount: number
  /** Links that are neither withdrawn nor expired. */
  invitationCount: number
}

/** A tree whose passphrase nobody can type: to spend on an unknown tree the time a known one takes. */
let decoyHash: Promise<string> | null = null

/** The trees of this instance and the passphrase of each. */
@inject()
export class TreeRegistry {
  constructor(
    private readonly grants: GrantRegistry,
    private readonly clock: Clock,
    private readonly invitations: InvitationRegistry
  ) {}

  /** Fails early, before the owner types a passphrase. */
  async assertAvailable(details: TreeDetails): Promise<TreeDetails> {
    const checked = requireTreeDetails(details)
    await this.requireFreeSlug(checked.slug)
    return checked
  }

  async requireFreeSlug(slug: string, client?: TransactionClientContract): Promise<void> {
    if (await Tree.findBy('slug', slug, { client })) {
      throw new TreeOperationError('E_TREE_EXISTS', 'There is a tree with that slug already')
    }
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

  /**
   * The new generation locks every device that used the old passphrase or a link
   * made under it, ends the connections of assistants approved with it, and
   * withdraws every link, in one step.
   */
  async changePassphrase(slug: string, passphrase: string): Promise<Tree> {
    const tree = await this.require(slug)
    tree.passphraseHash = await hash.make(requireStrongPassphrase(passphrase))
    tree.passphraseVersion += 1
    tree.passphraseGeneration = newPassphraseGeneration()
    await db.transaction(async (trx) => {
      await tree.useTransaction(trx).save()
      await this.grants.revokeAllOf(tree.id, trx)
      await this.invitations.withdrawAllOf(tree.id, trx)
    })
    return tree
  }

  /** `false` for no tree at all, after as much work as for one. */
  async verifyPassphrase(tree: Tree | null, passphrase: string): Promise<boolean> {
    const passphraseHash =
      tree?.passphraseHash ?? (await (decoyHash ??= hash.make(newPassphraseGeneration())))
    const isRight = await hash.verify(passphraseHash, normalizePassphrase(passphrase))
    return tree !== null && isRight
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
      .select({ assistantsAllowed: 'trees.assistants_allowed' })
      .select({ parserVersion: 'imports.parser_version' })
      .select(
        db
          .from('oauth_grants')
          .whereColumn('oauth_grants.tree_id', 'trees.id')
          .whereColumn('oauth_grants.passphrase_generation', 'trees.passphrase_generation')
          .whereNull('oauth_grants.revoked_at')
          .where('oauth_grants.expires_at', '>', this.clock.now().getTime())
          .count('*')
          .as('assistantCount')
      )
      .select(
        db
          .from('tree_invitations')
          .whereColumn('tree_invitations.tree_id', 'trees.id')
          .whereNull('tree_invitations.withdrawn_at')
          .where('tree_invitations.expires_at', '>', this.clock.now().getTime())
          .count('*')
          .as('invitationCount')
      )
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
    return rows.map((row) => ({
      ...row,
      livingPortraitsShown: Boolean(row.livingPortraitsShown),
      assistantsAllowed: Boolean(row.assistantsAllowed),
    }))
  }
}
