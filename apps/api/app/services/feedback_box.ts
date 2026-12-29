import { inject } from '@adonisjs/core'
import db from '@adonisjs/lucid/services/db'
import type { FeedbackNote, FeedbackState } from '@monkiroots/shared'
import { MAX_WAITING_FEEDBACK_PER_TREE } from '#domain/feedback_limits'
import { LIST_PAGE_SIZE } from '#domain/list_page'
import type Tree from '#models/tree'
import TreeFeedback from '#models/tree_feedback'
import { Clock } from '#services/clock'
import { affectedRows } from '#services/oauth/affected_rows'
import type { TreeSession } from '#services/unlock_cookie'

/** The notes that people inside each tree sent to whoever keeps it. */
@inject()
export class FeedbackBox {
  constructor(private readonly clock: Clock) {}

  /** `null` when the tree has as many notes waiting as it may hold. */
  send(tree: Tree, session: TreeSession, note: FeedbackNote): Promise<TreeFeedback | null> {
    return db.transaction(async (trx) => {
      // The write comes first, so that SQLite gives its lock before the count. It changes nothing.
      await trx.from('trees').where('id', tree.id).update({ id: tree.id })
      const [{ waiting }] = await trx
        .from('tree_feedback')
        .where('tree_id', tree.id)
        .whereNot('state', 'done')
        .count('* as waiting')
      if (Number(waiting) >= MAX_WAITING_FEEDBACK_PER_TREE) return null
      return TreeFeedback.create(
        {
          treeId: tree.id,
          sessionKey: session.key,
          invitationId: session.invitationId,
          personId: note.personId,
          page: note.page,
          text: note.text,
          state: 'new',
          createdAt: this.clock.now().getTime(),
        },
        { client: trx }
      )
    })
  }

  /** Newest first. `page` counts from 1. */
  async page(tree: Tree, page: number): Promise<{ feedback: TreeFeedback[]; total: number }> {
    const [{ total }] = await db.from('tree_feedback').where('tree_id', tree.id).count('* as total')
    const feedback = await this.#newestFirst(tree)
      .offset((page - 1) * LIST_PAGE_SIZE)
      .limit(LIST_PAGE_SIZE)
    return { feedback, total: Number(total) }
  }

  /** All of them, for the command of the owner. */
  of(tree: Tree): Promise<TreeFeedback[]> {
    return this.#newestFirst(tree).exec()
  }

  /** `null` when the tree has no note with that number. */
  async setState(tree: Tree, id: number, state: FeedbackState): Promise<TreeFeedback | null> {
    const feedback = await TreeFeedback.query().where({ tree_id: tree.id, id }).first()
    if (feedback === null) return null
    return feedback.merge({ state }).save()
  }

  /** Erases one for good. Whether there was one of this tree with that number. */
  async forget(tree: Tree, id: number): Promise<boolean> {
    const erased = await TreeFeedback.query().where({ tree_id: tree.id, id }).delete()
    return affectedRows(erased) === 1
  }

  /** Erases all of a tree for good, and says how many there were. */
  async forgetAllOf(tree: Tree): Promise<number> {
    const erased = await TreeFeedback.query().where('tree_id', tree.id).delete()
    return affectedRows(erased)
  }

  /**
   * Erases for good the notes of the sessions that came in with any of these links, and
   * says how many there were.
   */
  async forgetSentThrough(tree: Tree, invitationIds: readonly number[]): Promise<number> {
    let erased = 0
    // In parts: a statement takes so many values and no more.
    for (let from = 0; from < invitationIds.length; from += 500) {
      const part = invitationIds.slice(from, from + 500)
      const gone = await TreeFeedback.query()
        .where('tree_id', tree.id)
        .whereIn('invitation_id', part)
        .delete()
      erased += affectedRows(gone)
    }
    return erased
  }

  #newestFirst(tree: Tree) {
    return TreeFeedback.query()
      .where('tree_id', tree.id)
      .orderBy('created_at', 'desc')
      .orderBy('id', 'desc')
  }
}
