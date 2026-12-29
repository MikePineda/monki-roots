import { VISITOR_SIDES } from '@monkiroots/shared'
import type { VisitorIdentity, VisitorRecord } from '@monkiroots/shared'
import type TreeVisitor from '#models/tree_visitor'

const moment = (epochMs: number) => new Date(epochMs).toISOString()

/** What an answer says of a visitor, field by field. Never the key of their session. */
export function visitorRecord(visitor: TreeVisitor): VisitorRecord {
  const { id, invitationId, name, side, createdAt, updatedAt } = visitor
  return {
    id,
    invitationId,
    name,
    side: VISITOR_SIDES.find((known) => known === side) ?? null,
    identity: identityOf(visitor),
    createdAt: moment(createdAt),
    updatedAt: moment(updatedAt),
  }
}

/** A row that says nothing readable is somebody who said nothing more. */
function identityOf({
  identityKind,
  personId,
  through,
  partnerId,
  note,
}: TreeVisitor): VisitorIdentity {
  if (identityKind === 'person' && personId !== null) return { kind: 'person', personId }
  if (identityKind === 'descendant' && personId !== null && through !== null) {
    return { kind: 'descendant', ancestor: personId, through, partner: partnerId }
  }
  return { kind: 'other', personId: identityKind === 'other' ? personId : null, note }
}
