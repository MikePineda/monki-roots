import { FEEDBACK_PAGES, isFeedbackState } from '@monkiroots/shared'
import type { FeedbackEntry } from '@monkiroots/shared'
import type TreeFeedback from '#models/tree_feedback'
import type TreeVisitor from '#models/tree_visitor'
import { visitorRecord } from '#services/visitor_record'

/** What an answer says of a note, field by field, with what its sender said about themselves. */
export function feedbackEntry(feedback: TreeFeedback, visitor: TreeVisitor | null): FeedbackEntry {
  const { id, personId, page, text, state, createdAt } = feedback
  return {
    id,
    personId,
    page: FEEDBACK_PAGES.find((known) => known === page) ?? null,
    text,
    state: isFeedbackState(state) ? state : 'new',
    createdAt: new Date(createdAt).toISOString(),
    visitor: visitor === null ? null : visitorRecord(visitor),
  }
}
