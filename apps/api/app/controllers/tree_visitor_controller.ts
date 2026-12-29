import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import { personsOfVisitor, readVisitorAnswer } from '@monkiroots/shared'
import type { OwnVisitorRecord, VisitorRecord } from '@monkiroots/shared'
import { TreeApiError } from '#exceptions/tree_api_error'
import { TreeDoor } from '#services/tree_door'
import { VisitorBook } from '#services/visitor_book'
import { visitorRecord } from '#services/visitor_record'

/** What whoever uses this session says about themselves, and reads back. */
@inject()
export default class TreeVisitorController {
  constructor(
    private readonly book: VisitorBook,
    private readonly door: TreeDoor
  ) {}

  async show(ctx: HttpContext): Promise<OwnVisitorRecord> {
    ctx.response.header('Cache-Control', 'no-store')
    const { tree, session } = await this.door.inside(ctx)
    const visitor = await this.book.ofSession(tree, session)
    return { visitor: visitor === null ? null : visitorRecord(visitor) }
  }

  /**
   * Writes over what this session said before. Everybody it names has to be in what
   * the tree serves. What cannot be kept gets one answer that repeats nothing of it.
   */
  async update(ctx: HttpContext): Promise<VisitorRecord> {
    ctx.response.header('Cache-Control', 'no-store')
    const { tree, session } = await this.door.inside(ctx)
    const answer = readVisitorAnswer(ctx.request.body())
    if (answer === null || !(await this.door.serves(tree, personsOfVisitor(answer.identity)))) {
      throw new TreeApiError('E_INVALID_VISITOR')
    }
    this.door.spend(ctx, 'visitor_changes', session, 'E_TOO_MANY_VISITOR_CHANGES')
    const visitor = await this.book.write(tree, session, answer)
    if (visitor === null) throw new TreeApiError('E_TREE_VISITORS_FULL')
    return visitorRecord(visitor)
  }
}
