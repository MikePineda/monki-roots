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

/** Body of every error of the API. */
export interface ApiErrorBody {
  code: string
  message: string
}
