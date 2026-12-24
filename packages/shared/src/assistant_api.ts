/**
 * Who asks, judged by where the answer goes and never by the name it gives
 * itself: `known`, the chat app that owns that address; `local`, a program on
 * this computer; `unknown`, anybody else.
 */
export type AssistantTrust = 'known' | 'local' | 'unknown'

/** `GET /api/v1/oauth/requests/:requestId`: an assistant that waits for an answer. */
export interface AssistantRequest {
  trust: AssistantTrust
  /** The chat app when it is known, what a local program calls itself, else the host. */
  name: string
  /** Where the answer goes. */
  host: string
  /** ISO 8601. */
  expiresAt: string
  /** Those this browser has unlocked and that take assistants. */
  trees: { slug: string; name: string }[]
}

/** Body of `POST /api/v1/oauth/requests/:requestId/approve`. */
export interface ApproveAssistantRequest {
  /** Slug of the tree. */
  tree: string
  /** Left out for a tree this browser has unlocked. */
  passphrase?: string
}

/** The answer to an approval and to a denial. */
export interface AssistantDecision {
  /** Where the browser goes next: back to the assistant. */
  redirectUrl: string
}
