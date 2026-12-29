import { args, BaseCommand, flags } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import type { VisitorIdentity } from '@monkiroots/shared'
import { readRowId } from '#domain/row_id'
import { TreeOperationError } from '#domain/tree_operation_error'
import { reportingFailures } from '#services/command_output'
import { TreeRegistry } from '#services/tree_registry'
import { VisitorBook } from '#services/visitor_book'
import { visitorRecord } from '#services/visitor_record'

/**
 * Unlike every other command, this one prints what people typed: the owner asked to
 * read it. Nothing else of the server does.
 */
export default class TreeVisitors extends BaseCommand {
  static override commandName = 'tree:visitors'
  static override description =
    'List what the visitors of a tree said about themselves, or erase it'
  static override options: CommandOptions = { startApp: true }

  @args.string({ description: 'Slug of the tree' })
  declare slug: string

  @flags.string({ description: 'Number of the visitor to erase for good, or all' })
  declare forget?: string

  override async run() {
    await reportingFailures(this, async () => {
      const registry = await this.app.container.make(TreeRegistry)
      const book = await this.app.container.make(VisitorBook)
      const tree = await registry.require(this.slug)
      if (this.forget === 'all') {
        this.logger.success(`Visitors erased: ${await book.forgetAllOf(tree)}`)
        return
      }
      if (this.forget !== undefined) {
        const id = readRowId(this.forget)
        if (id === null || !(await book.forget(tree, id))) {
          throw new TreeOperationError(
            'E_UNKNOWN_VISITOR',
            'This tree has no visitor with that number'
          )
        }
        this.logger.success(`Visitor ${id} erased.`)
        return
      }
      const visitors = await book.of(tree)
      if (visitors.length === 0) {
        this.logger.info('No visitor of this tree said who they are.')
        return
      }
      const table = this.ui
        .table()
        .head(['Number', 'Name', 'Side', 'Says they are', 'Came in with', 'Last answer'])
      for (const visitor of visitors.map(visitorRecord)) {
        table.row([
          String(visitor.id),
          visitor.name ?? '-',
          visitor.side ?? '-',
          describe(visitor.identity),
          visitor.invitationId === null ? 'passphrase' : `link ${visitor.invitationId}`,
          visitor.updatedAt.slice(0, 16).replace('T', ' '),
        ])
      }
      table.render()
    })
  }
}

/** Persons by their id, never by a name of the tree. */
function describe(identity: VisitorIdentity): string {
  if (identity.kind === 'person') return `person ${identity.personId}`
  if (identity.kind === 'descendant') {
    const partner = identity.partner === null ? '' : ` and ${identity.partner}`
    return `descends from ${identity.ancestor}${partner} through ${identity.through}`
  }
  const near = identity.personId === null ? '' : ` near ${identity.personId}`
  return `another relation${near}${identity.note === null ? '' : `: ${identity.note}`}`
}
