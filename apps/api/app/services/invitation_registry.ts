import { inject } from '@adonisjs/core'
import db from '@adonisjs/lucid/services/db'
import type { TransactionClientContract } from '@adonisjs/lucid/types/database'
import type { DatabaseQueryBuilderContract } from '@adonisjs/lucid/types/querybuilder'
import { INVITATION_TERMS, keepsItsSessions } from '@monkiroots/shared'
import {
  GUEST_INVITATIONS_WINDOW_MS,
  MAX_GUEST_INVITATIONS_PER_DAY,
  MAX_GUEST_INVITATIONS_PER_ROOT_PER_DAY,
  MAX_OPEN_GUEST_INVITATIONS_PER_ROOT,
  MAX_OPEN_GUEST_INVITATIONS_PER_TREE,
  MAX_OPEN_KEEPER_INVITATIONS_PER_TREE,
} from '#domain/invitation_limits'
import { hashSecret, newSecret } from '#domain/oauth/secrets'
import Tree from '#models/tree'
import TreeInvitation from '#models/tree_invitation'
import { Clock } from '#services/clock'
import { affectedRows } from '#services/oauth/affected_rows'

export interface NewInvitation {
  /** The key of the device that makes it, as the device sent it. */
  deviceKey: string
  /** The invitation its maker came in with; `null` for the passphrase. */
  parentInvitationId: number | null
}

/**
 * Why no invitation was made. `locked`: the maker lost the tree while asking.
 * `tree_full`: the links made with the passphrase. `guests_full` and `guests_spent`:
 * those made by whoever came in through a link, open ones and those of the last day,
 * of the line of the maker or of the whole tree (`invitation_limits.ts`).
 */
export type MakeRefusal =
  | { refused: 'locked' | 'tree_full' | 'guests_full' }
  | { refused: 'guests_spent'; retryAfterSeconds: number }

export interface MadeInvitation {
  refused: null
  invitation: TreeInvitation
  /** Told once, to whoever made it. Only its hash is stored. */
  secret: string
}

/** The links into each tree: who may come in with one, and who came in with one may stay. */
@inject()
export class InvitationRegistry {
  constructor(private readonly clock: Clock) {}

  /**
   * Makes a link under the passphrase `tree` was read with. The checks and the row are
   * one step: a link whose maker was locked out meanwhile, by a new passphrase or by
   * withdrawing the link the maker came in with, is never born.
   */
  async make(tree: Tree, made: NewInvitation): Promise<MadeInvitation | MakeRefusal> {
    const now = this.clock.now().getTime()
    const makerKeyHash = hashSecret(made.deviceKey)
    const { lifetimeMs, maxUses } = INVITATION_TERMS
    return db.transaction(async (trx) => {
      // The write comes first, so that SQLite gives its lock before anything is read.
      const isCurrent = affectedRows(
        await trx
          .from('trees')
          .where({ id: tree.id, passphrase_generation: tree.passphraseGeneration })
          .update({ passphrase_generation: tree.passphraseGeneration })
      )
      const maker = made.parentInvitationId
      if (isCurrent !== 1 || (maker !== null && !(await this.keepsOpen(maker, tree, trx)))) {
        return { refused: 'locked' }
      }
      // Pools that never mix: what a guest makes takes nothing from the keeper.
      const root = maker === null ? null : await this.#rootOf(tree, maker, trx)
      const refusal =
        root === null
          ? await this.#refusalForTheKeeper(tree, now, trx)
          : await this.#refusalForAGuest(tree, root, now, trx)
      if (refusal !== null) return refusal

      const secret = newSecret('invitation')
      const invitation = await TreeInvitation.create(
        {
          treeId: tree.id,
          secretHash: hashSecret(secret),
          passphraseGeneration: tree.passphraseGeneration,
          makerKeyHash,
          parentInvitationId: maker,
          rootInvitationId: root,
          maxUses,
          usedCount: 0,
          lastUsedAt: null,
          withdrawnAt: null,
          expiresAt: now + lifetimeMs,
          createdAt: now,
        },
        { client: trx }
      )
      return { refused: null, invitation, secret }
    })
  }

  /**
   * The link of `tree` with that secret, whatever its state; `null` when there is none
   * under the current passphrase. As much work for no tree and for no secret at all,
   * so that no answer is faster than another.
   */
  async findBySecret(tree: Tree | null, secret: string | null): Promise<TreeInvitation | null> {
    const found = await TreeInvitation.query()
      .where('secret_hash', hashSecret(secret ?? ''))
      .where('tree_id', tree?.id ?? 0)
      .where('passphrase_generation', tree?.passphraseGeneration ?? '')
      .first()
    return tree === null || secret === null ? null : found
  }

  /**
   * Counts one more device, in one statement that asks again whether the link lets
   * somebody in: of many that come at once, no more pass than it has uses left.
   */
  async countUse(invitation: TreeInvitation, tree: Tree): Promise<boolean> {
    const now = this.clock.now().getTime()
    const counted = await db
      .from('tree_invitations')
      .where({ id: invitation.id, tree_id: tree.id })
      .where('passphrase_generation', tree.passphraseGeneration)
      .whereNull('withdrawn_at')
      .where('expires_at', '>', now)
      .whereColumn('used_count', '<', 'max_uses')
      .update({ used_count: db.raw('used_count + 1'), last_used_at: now })
    return affectedRows(counted) === 1
  }

  /**
   * Whether a session that came in with that link may go on: the link is of this tree
   * and of its current passphrase, and nobody withdrew it. Neither its age nor its uses
   * are asked: they limit who comes in, not who is inside.
   */
  async keepsOpen(
    invitationId: number,
    tree: Tree,
    trx?: TransactionClientContract
  ): Promise<boolean> {
    const row: { withdrawnAt: number | null } | null = await (trx ?? db)
      .from('tree_invitations')
      .where({ id: invitationId, tree_id: tree.id })
      .where('passphrase_generation', tree.passphraseGeneration)
      .select({ withdrawnAt: 'withdrawn_at' })
      .first()
    return row !== null && row !== undefined && keepsItsSessions(row)
  }

  /**
   * The link with that number and every link made by whoever came in through it, to any
   * depth; `null` when the tree has no link with that number.
   */
  async lineOf(tree: Tree, id: number): Promise<number[] | null> {
    const line: { id: number }[] = await db.rawQuery(
      `with recursive line(id) as (
         select id from tree_invitations where id = :id and tree_id = :treeId
         union
         select made.id from tree_invitations made
           join line on made.parent_invitation_id = line.id
       )
       select id from line`,
      { id, treeId: tree.id }
    )
    return line.length === 0 ? null : line.map((link) => link.id)
  }

  /** Those a device made for a tree, newest first, whatever became of them. */
  madeWith(tree: Tree, deviceKey: string): Promise<TreeInvitation[]> {
    return this.#newestFirst(tree).where('maker_key_hash', hashSecret(deviceKey)).exec()
  }

  /** Every link of a tree, newest first: for its owner. */
  of(tree: Tree): Promise<TreeInvitation[]> {
    return this.#newestFirst(tree).exec()
  }

  /**
   * Withdraws a link that this device made, with every link made by whoever came in
   * through it. `null` when the device made none with that number for this tree; else
   * how many links this call withdrew, which is none the second time.
   */
  withdrawMadeWith(tree: Tree, id: number, deviceKey: string): Promise<number | null> {
    return this.#withdraw(tree, id, hashSecret(deviceKey))
  }

  /** The same for the owner, whoever made it. */
  withdraw(tree: Tree, id: number): Promise<number | null> {
    return this.#withdraw(tree, id, null)
  }

  /** Withdraws every link of a tree and says how many there were. */
  async withdrawAllOf(treeId: number, trx?: TransactionClientContract): Promise<number> {
    const withdrawn = await (trx ?? db)
      .from('tree_invitations')
      .where('tree_id', treeId)
      .whereNull('withdrawn_at')
      .update({ withdrawn_at: this.clock.now().getTime() })
    return affectedRows(withdrawn)
  }

  /**
   * The link made with the passphrase that `maker` descends from, or is. Rows that a
   * version from before roots wrote have none yet: they get theirs first, so that every
   * link of a guest is counted for its line.
   */
  async #rootOf(tree: Tree, maker: number, trx: TransactionClientContract): Promise<number> {
    await trx.rawQuery(
      `with recursive line(id, root) as (
         select id, id from tree_invitations
          where tree_id = :treeId and parent_invitation_id is null
         union all
         select made.id, line.root from tree_invitations made
           join line on made.parent_invitation_id = line.id
       )
       update tree_invitations
          set root_invitation_id = (select root from line where line.id = tree_invitations.id)
        where tree_id = :treeId and parent_invitation_id is not null
          and root_invitation_id is null`,
      { treeId: tree.id }
    )
    const { root }: { root: number | null } = await trx
      .from('tree_invitations')
      .where({ id: maker, tree_id: tree.id })
      .select({ root: 'root_invitation_id' })
      .firstOrFail()
    return root ?? maker
  }

  async #refusalForTheKeeper(
    tree: Tree,
    now: number,
    trx: TransactionClientContract
  ): Promise<MakeRefusal | null> {
    const made = trx
      .from('tree_invitations')
      .where('tree_id', tree.id)
      .whereNull('parent_invitation_id')
    const open = await this.#open(made, tree, now)
    return open >= MAX_OPEN_KEEPER_INVITATIONS_PER_TREE ? { refused: 'tree_full' } : null
  }

  /**
   * First the share of the line of `root`, then the ceiling of the tree. A line whose
   * root was withdrawn is in neither count of a day: only whoever has the passphrase or
   * the server withdraws a root, so no guest gets a share back by withdrawing.
   */
  async #refusalForAGuest(
    tree: Tree,
    root: number,
    now: number,
    trx: TransactionClientContract
  ): Promise<MakeRefusal | null> {
    const ofGuests = () =>
      trx.from('tree_invitations').where('tree_id', tree.id).whereNotNull('parent_invitation_id')
    const ofTheLine = () => ofGuests().where('root_invitation_id', root)
    const ofLinesThatStand = () =>
      ofGuests().whereIn('root_invitation_id', (roots) =>
        roots
          .from('tree_invitations')
          .whereNull('parent_invitation_id')
          .whereNull('withdrawn_at')
          .select('id')
      )
    const days: [ReturnType<typeof ofGuests>, number][] = [
      [ofTheLine(), MAX_GUEST_INVITATIONS_PER_ROOT_PER_DAY],
      [ofLinesThatStand(), MAX_GUEST_INVITATIONS_PER_DAY],
    ]
    for (const [made, most] of days) {
      const [{ ofTheDay, first }] = await made
        .where('created_at', '>', now - GUEST_INVITATIONS_WINDOW_MS)
        .count('* as ofTheDay')
        .min('created_at as first')
      if (Number(ofTheDay) >= most) {
        const wait = Number(first) + GUEST_INVITATIONS_WINDOW_MS - now
        return { refused: 'guests_spent', retryAfterSeconds: Math.max(1, Math.ceil(wait / 1000)) }
      }
    }
    if ((await this.#open(ofTheLine(), tree, now)) >= MAX_OPEN_GUEST_INVITATIONS_PER_ROOT) {
      return { refused: 'guests_full' }
    }
    if ((await this.#open(ofGuests(), tree, now)) >= MAX_OPEN_GUEST_INVITATIONS_PER_TREE) {
      return { refused: 'guests_full' }
    }
    return null
  }

  /** How many of these links still let somebody in. */
  async #open(links: DatabaseQueryBuilderContract, tree: Tree, now: number): Promise<number> {
    const [{ open }] = await links
      // A version from before links changes a passphrase and marks nothing.
      .where('passphrase_generation', tree.passphraseGeneration)
      .whereNull('withdrawn_at')
      .where('expires_at', '>', now)
      .count('* as open')
    return Number(open)
  }

  #newestFirst(tree: Tree) {
    return TreeInvitation.query()
      .where('tree_id', tree.id)
      .orderBy('created_at', 'desc')
      .orderBy('id', 'desc')
  }

  /**
   * One statement marks the link and all that descend from it, to any depth, so no
   * link made meanwhile is left out: `make` waits for the same lock and then finds its
   * maker withdrawn.
   */
  #withdraw(tree: Tree, id: number, makerKeyHash: string | null): Promise<number | null> {
    return db.transaction(async (trx) => {
      const withdrawn = await trx.rawQuery(
        `with recursive line(id) as (
           select id from tree_invitations
            where id = :id and tree_id = :treeId
              and (:anyMaker = 1 or maker_key_hash = :makerKeyHash)
           union
           select made.id from tree_invitations made
             join line on made.parent_invitation_id = line.id
         )
         update tree_invitations set withdrawn_at = :now
          where withdrawn_at is null and id in (select id from line)`,
        {
          ...{ id, treeId: tree.id, now: this.clock.now().getTime() },
          ...{ anyMaker: makerKeyHash === null ? 1 : 0, makerKeyHash: makerKeyHash ?? '' },
        }
      )
      const query = trx.from('tree_invitations').where({ id, tree_id: tree.id })
      if (makerKeyHash !== null) query.where('maker_key_hash', makerKeyHash)
      const exists = (await query.select('id').first()) ?? null
      return exists === null ? null : Number(withdrawn?.changes ?? affectedRows(withdrawn))
    })
  }
}
