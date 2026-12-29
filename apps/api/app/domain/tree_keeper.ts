/** How a browser got into a tree, as far as it decides what it may do there. */
export interface SessionOrigin {
  /** The invitation it came in with; `null` for the passphrase. */
  invitationId: number | null
}

/**
 * Who keeps a tree, and so reads and erases what its visitors said and sent: whoever
 * came in with the passphrase. Everybody else comes in by a link. This is the only
 * place that says so: `TreeDoor.keeper` asks it for every route of the keeper, and the
 * summary of a tree for its `keeper`.
 */
export function keepsTheTree(session: SessionOrigin): boolean {
  return session.invitationId === null
}
