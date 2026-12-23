import { Injectable } from '@angular/core'
import { API_PREFIX, type HealthReport } from '@monkiroots/shared'

/** Reads `GET /api/health`: the version and commit of the running server. */
@Injectable({ providedIn: 'root' })
export class HealthClient {
  /** Rejects when the server is unreachable or answers anything but a healthy report. */
  async read(signal?: AbortSignal): Promise<HealthReport> {
    const response = await fetch(`${API_PREFIX}/health`, { signal })
    if (!response.ok) {
      throw new Error(`The health check answered ${response.status}`)
    }
    return (await response.json()) as HealthReport
  }
}
