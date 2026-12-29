import { args, BaseCommand, flags } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import type { VisitorIdentity } from '@monkiroots/shared'
import { quotedText } from '#domain/quoted_text'
import { readRowId } from '#domain/row_id'
import { TreeOperationError } from '#domain/tree_operation_error'
import { reportingFailures } from '#services/command_output'
import { InvitationRegistry } from '#services/invitation_registry'
import { TreeRegistry } from '#services/tree_registry'
import { VisitorBook } from '#services/visitor_book'
import { visitorRecord } from '#services/visitor_record'

/**
 * Unlike every other command, this one prints what people typed: the owner asked to
 * read it. Nothing else of the server does. A name and a note have a cell of their
 * own, between quotes (`quotedText`), so nothing typed passes for another cell or for
 * the words of the command.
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

  @flags.string({
    description: 'Number of a link: erase whoever came in with it or with a link made through it',
  })
  declare forgetLink?: string

  override async run() {
    await reportingFailures(this, async () => {
      const registry = await this.app.container.make(TreeRegistry)
      const book = await this.app.container.make(VisitorBook)
      const tree = await registry.require(this.slug)
      if (this.forgetLink !== undefined) {
        const invitations = await this.app.container.make(InvitationRegistry)
        const id = readRowId(this.forgetLink)
        const line = id === null ? null : await invitations.lineOf(tree, id)
        if (line === null) {
          throw new TreeOperationError(
            'E_UNKNOWN_INVITATION',
            'This tree has no link with that number'
          )
        }
        const erased = await book.forgetCameThrough(tree, line)
        this.logger.success(
          `Visitors erased: ${erased}, who came in with link ${id} or with one of the ${line.length - 1} made through it.`
        )
        return
      }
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
        .head(['Number', 'Name', 'Side', 'Says they are', 'Note', 'Came in with', 'Last answer'])
      for (const visitor of visitors.map(visitorRecord)) {
        table.row([
          String(visitor.id),
          visitor.name === null ? '-' : quotedText(visitor.name),
          visitor.side ?? '-',
          describe(visitor.identity),
          noteOf(visitor.identity),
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
  return `another relation${identity.personId === null ? '' : ` near ${identity.personId}`}`
}

/** What they wrote in their own words. */
function noteOf(identity: VisitorIdentity): string {
  return identity.kind !== 'other' || identity.note === null ? '-' : quotedText(identity.note)
}
