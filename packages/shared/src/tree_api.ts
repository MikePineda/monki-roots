import { API_PREFIX } from './api_prefix.ts'

/** Prefix of the versioned routes. `/api/health` stays outside: infrastructure depends on it. */
export const API_V1_PREFIX = `${API_PREFIX}/v1`

/** `GET /api/v1/trees/:slug`, and the answer to a successful unlock. */
export interface TreeSummary {
  slug: string
  name: string
  /** Whether this browser may read the snapshot. */
  unlocked: boolean
  /** Version of the served snapshot; `null` while locked or before the first import. */
  snapshotVersion: number | null
  /** Persons from before this year are legendary; `null` while locked. */
  legendCutoffYear: number | null
  /**
   * What the owner gives an assistant to connect it to this tree. Left out while
   * locked, and when the tree or the server takes none.
   */
  connectorUrl?: string
  /**
   * `true` when this browser keeps the tree: it may read and erase what visitors said
   * about themselves and the notes they sent. Left out for everybody else.
   */
  keeper?: true
}

/** Body of `POST /api/v1/trees/:slug/unlock`. */
export interface UnlockTreeRequest {
  passphrase: string
}

/** `GET /api/v1/trees/:slug/portraits`: who has a portrait that may be shown, by id. */
export interface PortraitIndex {
  portraits: PortraitEntry[]
}

export interface PortraitEntry {
  /** As the snapshot spells it. Percent-encode it in an address. */
  personId: string
  /** Changes with the image. With `?v=<version>` the image is cached for good. */
  version: string
  /** In pixels. */
  width: number
  height: number
}

/** Codes the tree routes answer with, next to a message for developers. */
export type TreeApiErrorCode =
  /**
   * Unknown tree. For a snapshot and for portraits also: locked, or nothing
   * imported yet. For one portrait also: there is none that may be shown.
   */
  | 'E_TREE_NOT_FOUND'
  /** What an assistant asked was answered already, or waited too long. */
  | 'E_REQUEST_NOT_FOUND'
  | 'E_INVALID_PASSPHRASE'
  /** `Retry-After` says how many seconds to wait. */
  | 'E_TOO_MANY_REQUESTS'
  | 'E_CROSS_SITE_REQUEST'
  | 'E_UNSUPPORTED_MEDIA_TYPE'
  | 'E_INVALID_JSON'
  | 'E_VALIDATION_ERROR'
  /**
   * A link that opens nothing, whatever the reason: unknown, of another tree, expired,
   * used up, withdrawn or not a link at all. Also an invitation that this device did
   * not make, when it asks to withdraw it.
   */
  | 'E_INVITATION_NOT_FOUND'
  /** `X-Device-Key` is missing or is not a key. */
  | 'E_DEVICE_KEY_REQUIRED'
  /** This session made too many links in an hour. `Retry-After` says how long to wait. */
  | 'E_TOO_MANY_INVITATIONS'
  /** The tree has as many links as it may hold: one has to be withdrawn or expire. */
  | 'E_TREE_INVITATIONS_FULL'
  | 'E_GUEST_INVITATIONS_FULL'
  | 'E_TOO_MANY_GUEST_INVITATIONS'
  | 'E_TREE_VISITORS_FULL'
  /** What a visitor says cannot be kept, or names somebody the tree does not serve. */
  | 'E_INVALID_VISITOR'
  /** This session changed its answer too often in an hour. `Retry-After` as above. */
  | 'E_TOO_MANY_VISITOR_CHANGES'
  | 'E_VISITOR_NOT_FOUND'
  /** A note that cannot be kept, or about somebody the tree does not serve. */
  | 'E_INVALID_FEEDBACK'
  /** This session sent too many notes in an hour. `Retry-After` as above. */
  | 'E_TOO_MANY_FEEDBACK'
  /** The tree has as many notes waiting as it may hold: its keeper has to handle some. */
  | 'E_TREE_FEEDBACK_FULL'
  | 'E_FEEDBACK_NOT_FOUND'
  /** The tree is open here, and this is only for whoever keeps it. */
  | 'E_KEEPER_ONLY'

/** Body of every error of the API. */
export interface ApiErrorBody {
  code: string
  message: string
}
