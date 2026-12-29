import { inject } from '@adonisjs/core'
import db from '@adonisjs/lucid/services/db'
import type { VisitorAnswer } from '@monkiroots/shared'
import { LIST_PAGE_SIZE } from '#domain/list_page'
import { keepsTheTree } from '#domain/tree_keeper'
import { MAX_VISITORS_PER_TREE } from '#domain/visitor_limits'
import type Tree from '#models/tree'
import TreeVisitor from '#models/tree_visitor'
import { Clock } from '#services/clock'
import { affectedRows } from '#services/oauth/affected_rows'
import type { TreeSession } from '#services/unlock_cookie'

/** What the visitors of each tree said about themselves: one row for each session. */
@inject()
export class VisitorBook {
  constructor(private readonly clock: Clock) {}

  /**
   * Writes what a session says, over what it said before. `null` when it said nothing
   * before and the tree has as many records as it may hold.
   */
  write(tree: Tree, session: TreeSession, answer: VisitorAnswer): Promise<TreeVisitor | null> {
    const now = this.clock.now().getTime()
    const { identity } = answer
    const said = {
      name: answer.name,
      side: answer.side,
      identity_kind: identity.kind,
      person_id: identity.kind === 'descendant' ? identity.ancestor : identity.personId,
      through: identity.kind === 'descendant' ? identity.through : null,
      partner_id: identity.kind === 'descendant' ? identity.partner : null,
      note: identity.kind === 'other' ? identity.note : null,
      updated_at: now,
    }
    const own = { tree_id: tree.id, session_key: session.key }
    return db.transaction(async (trx) => {
      // The write comes first, so that SQLite gives its lock before the count. It changes nothing.
      await trx.from('trees').where('id', tree.id).update({ id: tree.id })
      const before = await trx.from('tree_visitors').where(own).select('id').first()
      // Whoever keeps the tree is the one who makes room: a full book never refuses them.
      if (!before && !keepsTheTree(session)) {
        const [{ kept }] = await trx
          .from('tree_visitors')
          .where('tree_id', tree.id)
          .count('* as kept')
        if (Number(kept) >= MAX_VISITORS_PER_TREE) return null
      }
      // One statement: two answers of one session at once still make one row.
      await trx
        .table('tree_visitors')
        .insert({ ...said, ...own, invitation_id: session.invitationId, created_at: now })
        .onConflict(['tree_id', 'session_key'])
        .merge(said)
      return TreeVisitor.query({ client: trx }).where(own).firstOrFail()
    })
  }

  ofSession(tree: Tree, session: TreeSession): Promise<TreeVisitor | null> {
    return TreeVisitor.query().where({ tree_id: tree.id, session_key: session.key }).first()
  }

  /** Those of the sessions with these keys, by key: who sent each note of a page. */
  async ofSessions(tree: Tree, keys: readonly string[]): Promise<Map<string, TreeVisitor>> {
    const visitors = await TreeVisitor.query()
      .where('tree_id', tree.id)
      .whereIn('session_key', [...new Set(keys)])
    return new Map(visitors.map((visitor) => [visitor.sessionKey, visitor]))
  }

  /** Whoever answered last comes first. `page` counts from 1. */
  async page(tree: Tree, page: number): Promise<{ visitors: TreeVisitor[]; total: number }> {
    const [{ total }] = await db.from('tree_visitors').where('tree_id', tree.id).count('* as total')
    const visitors = await this.#lastFirst(tree)
      .offset((page - 1) * LIST_PAGE_SIZE)
      .limit(LIST_PAGE_SIZE)
    return { visitors, total: Number(total) }
  }

  /** All of them, for the command of the owner. */
  of(tree: Tree): Promise<TreeVisitor[]> {
    return this.#lastFirst(tree).exec()
  }

  /** Erases one for good. Whether there was one of this tree with that number. */
  async forget(tree: Tree, id: number): Promise<boolean> {
    const erased = await TreeVisitor.query().where({ tree_id: tree.id, id }).delete()
    return affectedRows(erased) === 1
  }

  /** Erases all of a tree for good, and says how many there were. */
  async forgetAllOf(tree: Tree): Promise<number> {
    const erased = await TreeVisitor.query().where('tree_id', tree.id).delete()
    return affectedRows(erased)
  }

  /**
   * Erases for good what the sessions that came in with any of these links said, and
   * says how many there were.
   */
  async forgetCameThrough(tree: Tree, invitationIds: readonly number[]): Promise<number> {
    let erased = 0
    // In parts: a statement takes so many values and no more.
    for (let from = 0; from < invitationIds.length; from += 500) {
      const part = invitationIds.slice(from, from + 500)
      const gone = await TreeVisitor.query()
        .where('tree_id', tree.id)
        .whereIn('invitation_id', part)
        .delete()
      erased += affectedRows(gone)
    }
    return erased
  }

  #lastFirst(tree: Tree) {
    return TreeVisitor.query()
      .where('tree_id', tree.id)
      .orderBy('updated_at', 'desc')
      .orderBy('id', 'desc')
  }
}
