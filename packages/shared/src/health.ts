/** `GET /api/health` with status 200. */
export interface HealthReport {
  status: 'ok'
  /** Version of the running build (root package.json). */
  version: string
  /** Commit of the running build, or `dev` outside an image. */
  sha: string
}

/** `GET /api/health` with status 503: the database did not answer. */
export interface DegradedHealthReport {
  status: 'degraded'
}
