import { randomBytes } from 'node:crypto'
import Factory from '@adonisjs/lucid/factories'
import TreeVisitor from '#models/tree_visitor'

let made = 0

/**
 * What a visitor who came in with the passphrase said: that they are the first person
 * of `syntheticTree`. It needs `treeId`. The names are as invented as the trees.
 */
export const TreeVisitorFactory = Factory.define(TreeVisitor, () => {
  const createdAt = Date.now() + ++made
  return {
    sessionKey: randomBytes(32).toString('hex'),
    invitationId: null,
    name: `Brisella Fizzlemoor ${made}`,
    side: 'maternal',
    identityKind: 'person',
    personId: 'S000001',
    through: null,
    partnerId: null,
    note: null,
    createdAt,
    updatedAt: createdAt,
  }
})
  .state('descendant', (visitor) => {
    visitor.identityKind = 'descendant'
    visitor.through = 'mf'
    visitor.partnerId = 'S000002'
  })
  .state('other', (visitor) => {
    visitor.identityKind = 'other'
    visitor.personId = null
    visitor.note = 'A neighbour of the Glimworths'
  })
  .build()
