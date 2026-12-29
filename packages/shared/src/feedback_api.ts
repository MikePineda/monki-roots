import type { FeedbackNote, FeedbackState } from './domain/visitor/feedback_note.ts'
import type { VisitorRecord } from './visitor_api.ts'

/** The answer to `POST /api/v1/trees/:slug/feedback`, whose body is a `FeedbackNote`. */
export interface FeedbackReceipt {
  id: number
  /** ISO 8601. */
  createdAt: string
}

/** A note as whoever keeps the tree reads it. */
export interface FeedbackEntry extends FeedbackNote {
  id: number
  state: FeedbackState
  createdAt: string
  /** What the session that sent it said about itself, if it said anything and it was not erased. */
  visitor: VisitorRecord | null
}

/** `GET /api/v1/trees/:slug/feedback?page=1`, for whoever keeps the tree: newest first. */
export interface FeedbackPageOfEntries {
  feedback: FeedbackEntry[]
  /** From 1. */
  page: number
  perPage: number
  total: number
}

/** Body of `PATCH /api/v1/trees/:slug/feedback/:id`, which answers with the `FeedbackEntry`. */
export interface FeedbackStateChange {
  state: FeedbackState
}
