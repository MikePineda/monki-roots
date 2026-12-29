import type { VisitorAnswer } from './domain/visitor/visitor_answer.ts'

/**
 * What the server keeps of what a visitor said about themselves: one record for each
 * session, changed in place when they answer again. `PUT /api/v1/trees/:slug/visitor`
 * takes a `VisitorAnswer` and answers with this.
 */
export interface VisitorRecord extends VisitorAnswer {
  id: number
  /** The invitation they came in with; `null` for the passphrase, or for one erased. */
  invitationId: number | null
  /** ISO 8601. */
  createdAt: string
  updatedAt: string
}

/** `GET /api/v1/trees/:slug/visitor`: what this session said, or `null` so far. */
export interface OwnVisitorRecord {
  visitor: VisitorRecord | null
}

/** `GET /api/v1/trees/:slug/visitors?page=1`, for whoever keeps the tree: last answer first. */
export interface VisitorPage {
  visitors: VisitorRecord[]
  /** From 1. */
  page: number
  perPage: number
  total: number
}
