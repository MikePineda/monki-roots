import { Injectable } from '@angular/core'
import type { WorldMap } from '../../domain/origins/world_map'

/**
 * The shapes of the countries (public/geo/world.json), downloaded when the map is
 * first opened. The service worker keeps the file from then on.
 */
@Injectable({ providedIn: 'root' })
export class WorldMapClient {
  private world: Promise<WorldMap> | null = null

  /** Rejects when it cannot be downloaded; the next call tries again. */
  load(): Promise<WorldMap> {
    if (this.world === null) {
      this.world = download()
      this.world.catch(() => (this.world = null))
    }
    return this.world
  }
}

async function download(): Promise<WorldMap> {
  const response = await fetch('/geo/world.json')
  if (!response.ok) throw new Error(`Could not load the world map (${response.status})`)
  return (await response.json()) as WorldMap
}
