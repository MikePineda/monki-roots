import { args, BaseCommand, flags } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import { quotedText } from '#domain/quoted_text'
import { readRowId } from '#domain/row_id'
import { TreeOperationError } from '#domain/tree_operation_error'
import { reportingFailures } from '#services/command_output'
import { FeedbackBox } from '#services/feedback_box'
import { feedbackEntry } from '#services/feedback_entry'
import { InvitationRegistry } from '#services/invitation_registry'
import { TreeRegistry } from '#services/tree_registry'
import { VisitorBook } from '#services/visitor_book'

/**
 * Unlike every other command, this one prints what people typed: the owner asked to
 * read it. Nothing else of the server does. A name and each line of a text have a
 * line of their own, with a label and between quotes (`quotedText`): the first line
 * of a note holds only words and numbers of the command, so nothing typed passes
 * for them.
 */
export default class TreeFeedbackNotes extends BaseCommand {
  static override commandName = 'tree:feedback'
  static override description = 'List the notes that people sent about a tree, or erase them'
  static override options: CommandOptions = { startApp: true }

  @args.string({ description: 'Slug of the tree' })
  declare slug: string

  @flags.string({ description: 'Number of the note to erase for good, or all' })
  declare forget?: string

  @flags.string({
    description: 'Number of a link: erase the notes of whoever came in with it or below it',
  })
  declare forgetLink?: string

  override async run() {
    await reportingFailures(this, async () => {
      const registry = await this.app.container.make(TreeRegistry)
      const box = await this.app.container.make(FeedbackBox)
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
        const erased = await box.forgetSentThrough(tree, line)
        this.logger.success(
          `Notes erased: ${erased}, from whoever came in with link ${id} or with one of the ${line.length - 1} made through it.`
        )
        return
      }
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
            : `visitor ${entry.visitor.id}`
        this.logger.info(
          [
            `Note ${entry.id}, ${entry.state}, ${entry.createdAt.slice(0, 16).replace('T', ' ')}`,
            `from ${from}`,
            `about ${entry.personId === null ? 'nobody' : `person ${entry.personId}`}`,
            `page ${entry.page ?? '-'}`,
          ].join(' | ')
        )
        const name = entry.visitor?.name ?? null
        if (entry.visitor !== null) {
          this.logger.info(`  name: ${name === null ? '-' : quotedText(name)}`)
        }
        for (const line of entry.text.split('\n')) this.logger.info(`  text: ${quotedText(line)}`)
      }
    })
  }
}
