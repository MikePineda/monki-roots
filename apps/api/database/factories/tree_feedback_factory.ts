import { randomBytes } from 'node:crypto'
import Factory from '@adonisjs/lucid/factories'
import TreeFeedback from '#models/tree_feedback'

let made = 0

/** A new note about nobody, from a session that said nothing about itself. It needs `treeId`. */
export const TreeFeedbackFactory = Factory.define(TreeFeedback, () => ({
  sessionKey: randomBytes(32).toString('hex'),
  invitationId: null,
  personId: null,
  page: null,
  text: `Quimbo was not born in Quarzel (${++made})`,
  state: 'new',
  createdAt: Date.now() + made,
}))
  .state('seen', (feedback) => {
    feedback.state = 'seen'
  })
  .state('done', (feedback) => {
    feedback.state = 'done'
  })
  .build()
