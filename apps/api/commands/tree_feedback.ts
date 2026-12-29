import { args, BaseCommand, flags } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import { readRowId } from '#domain/row_id'
import { TreeOperationError } from '#domain/tree_operation_error'
import { reportingFailures } from '#services/command_output'
import { FeedbackBox } from '#services/feedback_box'
import { feedbackEntry } from '#services/feedback_entry'
import { TreeRegistry } from '#services/tree_registry'
import { VisitorBook } from '#services/visitor_book'

/**
 * Unlike every other command, this one prints what people typed: the owner asked to
 * read it. Nothing else of the server does.
 */
export default class TreeFeedbackNotes extends BaseCommand {
  static override commandName = 'tree:feedback'
  static override description = 'List the notes that people sent about a tree, or erase them'
  static override options: CommandOptions = { startApp: true }

  @args.string({ description: 'Slug of the tree' })
  declare slug: string

  @flags.string({ description: 'Number of the note to erase for good, or all' })
  declare forget?: string

  override async run() {
    await reportingFailures(this, async () => {
      const registry = await this.app.container.make(TreeRegistry)
      const box = await this.app.container.make(FeedbackBox)
      const book = await this.app.container.make(VisitorBook)
      const tree = await registry.require(this.slug)
      if (this.forget === 'all') {
        this.logger.success(`Notes erased: ${await box.forgetAllOf(tree)}`)
        return
      }
      if (this.forget !== undefined) {
        const id = readRowId(this.forget)
        if (id === null || !(await box.forget(tree, id))) {
          throw new TreeOperationError(
            'E_UNKNOWN_FEEDBACK',
            'This tree has no note with that number'
          )
        }
        this.logger.success(`Note ${id} erased.`)
        return
      }
      const notes = await box.of(tree)
      if (notes.length === 0) {
        this.logger.info('Nobody sent a note about this tree.')
        return
      }
      const senders = await book.ofSessions(
        tree,
        notes.map(({ sessionKey }) => sessionKey)
      )
      // One under the other: a note has lines of its own, which no table keeps.
      for (const note of notes) {
        const entry = feedbackEntry(note, senders.get(note.sessionKey) ?? null)
        const from =
          entry.visitor === null
            ? 'somebody who did not say who they are'
            : `visitor ${entry.visitor.id} (${entry.visitor.name ?? 'no name'})`
        this.logger.info(
          [
            `Note ${entry.id}, ${entry.state}, ${entry.createdAt.slice(0, 16).replace('T', ' ')}`,
            `from ${from}`,
            `about ${entry.personId === null ? 'nobody' : `person ${entry.personId}`}`,
            `page ${entry.page ?? '-'}`,
          ].join(' | ')
        )
        for (const line of entry.text.split('\n')) this.logger.info(`  ${line}`)
      }
    })
  }
}
