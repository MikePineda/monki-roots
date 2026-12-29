import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import { Logger } from '@adonisjs/core/logger'
import type { VisitorPage } from '@monkiroots/shared'
import { LIST_PAGE_SIZE, readPage } from '#domain/list_page'
import { readRowId } from '#domain/row_id'
import { TreeApiError } from '#exceptions/tree_api_error'
import { TreeDoor } from '#services/tree_door'
import { VisitorBook } from '#services/visitor_book'
import { visitorRecord } from '#services/visitor_record'

/** What the visitors of a tree said about themselves, for whoever keeps it. */
@inject()
export default class TreeVisitorsController {
  constructor(
    private readonly book: VisitorBook,
    private readonly door: TreeDoor,
    private readonly logger: Logger
  ) {}

  async index(ctx: HttpContext): Promise<VisitorPage> {
    ctx.response.header('Cache-Control', 'no-store')
    const { tree } = await this.door.keeper(ctx)
    const page = readPage(ctx.request.qs().page)
    const { visitors, total } = await this.book.page(tree, page)
    return { visitors: visitors.map(visitorRecord), page, perPage: LIST_PAGE_SIZE, total }
  }

  /** Erases for good. The notes that session sent stay, tied to nobody. */
  async destroy(ctx: HttpContext): Promise<void> {
    ctx.response.header('Cache-Control', 'no-store')
    const { tree } = await this.door.keeper(ctx)
    const id = readRowId(ctx.params.id)
    if (id === null || !(await this.book.forget(tree, id))) {
      throw new TreeApiError('E_VISITOR_NOT_FOUND')
    }
    this.logger.info({ visitor: { tree: tree.id, id } }, 'visitor erased')
    ctx.response.noContent()
  }
}
