import { inject } from '@adonisjs/core'
import db from '@adonisjs/lucid/services/db'
import type { TransactionClientContract } from '@adonisjs/lucid/types/database'
import type { LivingPolicy } from '@monkiroots/shared'
import Snapshot from '#models/snapshot'
import type Tree from '#models/tree'
import { requireLegendCutoffYear } from '#domain/tree_details'
import { TreeOperationError } from '#domain/tree_operation_error'
import { Clock } from '#services/clock'
import { PlaceCorrectionStore } from '#services/place_correction_store'
import { publishRebuilt, rebuildSnapshot } from '#services/snapshot_rebuilder'
import { lockTree } from '#services/tree_lock'
import { GrantRegistry } from '#services/oauth/grant_registry'
import { TreeRegistry } from '#services/tree_registry'

/** What is absent stays as it is. */
export interface TreePolicyChanges {
  livingPolicy?: LivingPolicy
  livingPortraitsShown?: boolean
  /** Refusing them also ends the connections there are. */
  assistantsAllowed?: boolean
  legendCutoffYear?: number
}

/** Changes what a tree tells, and rebuilds from the stored source what the change alters. */
@inject()
export class TreePolicyChanger {
  constructor(
    private readonly registry: TreeRegistry,
    private readonly grants: GrantRegistry,
    private readonly clock: Clock,
    private readonly corrections: PlaceCorrectionStore
  ) {}

  /** The version served afterwards, or `null` when the tree has nothing to serve yet. */
  async change(slug: string, changes: TreePolicyChanges): Promise<number | null> {
    const { assistantsAllowed } = changes
    const tree = await this.registry.require(slug)
    if (Object.values(changes).every((change) => change === undefined)) {
      throw new TreeOperationError('E_INVALID_POLICY_OPTIONS', 'Say what to change')
    }
    // A rebuild can fail: nobody is let in before it is done, nor kept in until then.
    if (assistantsAllowed === false) await this.#setAssistants(tree, false)
    const version = await this.#apply(tree, changes)
    if (assistantsAllowed) await this.#setAssistants(tree, true)
    return version
  }

  async #apply(tree: Tree, changes: TreePolicyChanges): Promise<number | null> {
    const { livingPolicy, livingPortraitsShown, legendCutoffYear } = changes
    if (livingPolicy !== undefined || legendCutoffYear !== undefined) {
      return this.#rebuild(tree, changes)
    }
    // Nothing that is served depends on it: portraits are decided on each request.
    await savePortraitSetting(db, tree, livingPortraitsShown)
    const served = await Snapshot.query()
      .where('id', tree.currentSnapshotId ?? 0)
      .select('version')
      .first()
    return served?.version ?? null
  }

  /** Served by nobody's snapshot: it is asked on every call of an assistant. */
  async #setAssistants({ id }: Tree, assistantsAllowed: boolean): Promise<void> {
    await db.transaction(async (trx) => {
      await trx.from('trees').where('id', id).update({ assistants_allowed: assistantsAllowed })
      if (!assistantsAllowed) await this.grants.revokeAllOf(id, trx)
    })
  }

  async #rebuild(tree: Tree, changes: TreePolicyChanges): Promise<number | null> {
    const { livingPolicy = tree.livingPolicy, livingPortraitsShown } = changes
    const legendCutoffYear = requireLegendCutoffYear(
      changes.legendCutoffYear ?? tree.legendCutoffYear
    )
    const rebuilt = { livingPolicy, legendCutoffYear }
    if (tree.currentSnapshotId === null) {
      await db.transaction(async (trx) => {
        await lockTree(trx, tree)
        await savePortraitSetting(trx, tree, livingPortraitsShown)
        await tree.merge(rebuilt).save()
      })
      return null
    }

    const kept = await this.corrections.of(tree.id)
    const { corrections } = kept
    const snapshot = await rebuildSnapshot(tree.currentSnapshotId, {
      ...{ livingPolicy, legendCutoffYear, corrections, now: this.clock.now() },
      isExplicit: changes.livingPolicy !== undefined,
    })

    return db.transaction(async (trx) => {
      await lockTree(trx, tree)
      await this.corrections.requireUnchanged(trx, tree.id, kept)
      await savePortraitSetting(trx, tree, livingPortraitsShown)
      return publishRebuilt(trx, tree.merge(rebuilt), snapshot)
    })
  }
}

/**
 * Always writes it, whatever the tree said when it was read: another command may
 * have changed it since, and hiding somebody must never be skipped as done.
 */
async function savePortraitSetting(
  client: Pick<TransactionClientContract, 'from'>,
  { id }: Tree,
  livingPortraitsShown: boolean | undefined
): Promise<void> {
  if (livingPortraitsShown === undefined) return
  await client.from('trees').where('id', id).update({
    living_portraits_shown: livingPortraitsShown,
  })
}
