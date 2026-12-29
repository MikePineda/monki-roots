import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import { Logger } from '@adonisjs/core/logger'
import { isFeedbackState, readFeedbackNote } from '@monkiroots/shared'
import type { FeedbackEntry, FeedbackPageOfEntries, FeedbackReceipt } from '@monkiroots/shared'
import { LIST_PAGE_SIZE, readPage } from '#domain/list_page'
import { readRowId } from '#domain/row_id'
import { TreeApiError } from '#exceptions/tree_api_error'
import { FeedbackBox } from '#services/feedback_box'
import { feedbackEntry } from '#services/feedback_entry'
import { TreeDoor } from '#services/tree_door'
import { VisitorBook } from '#services/visitor_book'

/** "Something is not right": anybody inside sends a note, and whoever keeps the tree reads it. */
@inject()
export default class TreeFeedbackController {
  constructor(
    private readonly book: VisitorBook,
    private readonly box: FeedbackBox,
    private readonly door: TreeDoor,
    private readonly logger: Logger
  ) {}

  /** What cannot be kept gets one answer that repeats nothing of it. */
  async store(ctx: HttpContext): Promise<FeedbackReceipt> {
    ctx.response.header('Cache-Control', 'no-store')
    const { tree, session } = await this.door.inside(ctx)
    const note = readFeedbackNote(ctx.request.body())
    const about = note === null || note.personId === null ? [] : [note.personId]
    if (note === null || !(await this.door.serves(tree, about))) {
      throw new TreeApiError('E_INVALID_FEEDBACK')
    }
    this.door.spend(ctx, 'feedback', session, 'E_TOO_MANY_FEEDBACK')
    const feedback = await this.box.send(tree, session, note)
    if (feedback === null) throw new TreeApiError('E_TREE_FEEDBACK_FULL')

    this.logger.info({ feedback: { tree: tree.id, id: feedback.id } }, 'feedback sent')
    ctx.response.status(201)
    return { id: feedback.id, createdAt: new Date(feedback.createdAt).toISOString() }
  }

  async index(ctx: HttpContext): Promise<FeedbackPageOfEntries> {
    ctx.response.header('Cache-Control', 'no-store')
    const { tree } = await this.door.keeper(ctx)
    const page = readPage(ctx.request.qs().page)
    const { feedback, total } = await this.box.page(tree, page)
    const senders = await this.book.ofSessions(
      tree,
      feedback.map(({ sessionKey }) => sessionKey)
    )
    return {
      feedback: feedback.map((note) => feedbackEntry(note, senders.get(note.sessionKey) ?? null)),
      page,
      perPage: LIST_PAGE_SIZE,
      total,
    }
  }

  async update(ctx: HttpContext): Promise<FeedbackEntry> {
    ctx.response.header('Cache-Control', 'no-store')
    const { tree } = await this.door.keeper(ctx)
    const id = readRowId(ctx.params.id)
    const { state } = (ctx.request.body() ?? {}) as { state?: unknown }
    if (!isFeedbackState(state)) throw new TreeApiError('E_INVALID_FEEDBACK')
    const feedback = id === null ? null : await this.box.setState(tree, id, state)
    if (feedback === null) throw new TreeApiError('E_FEEDBACK_NOT_FOUND')

    const senders = await this.book.ofSessions(tree, [feedback.sessionKey])
    return feedbackEntry(feedback, senders.get(feedback.sessionKey) ?? null)
  }

  async destroy(ctx: HttpContext): Promise<void> {
    ctx.response.header('Cache-Control', 'no-store')
    const { tree } = await this.door.keeper(ctx)
    const id = readRowId(ctx.params.id)
    if (id === null || !(await this.box.forget(tree, id))) {
      throw new TreeApiError('E_FEEDBACK_NOT_FOUND')
    }
    this.logger.info({ feedback: { tree: tree.id, id } }, 'feedback erased')
    ctx.response.noContent()
  }
}
