import { inject } from '@adonisjs/core'
import db from '@adonisjs/lucid/services/db'
import type { PortraitEntry } from '@monkiroots/shared'
import Portrait from '#models/portrait'
import { mayShowPortrait } from '#domain/portrait_visibility'
import type { PortraitConditions } from '#domain/portrait_visibility'
import { ServedPersons } from '#services/served_persons'
import type { ServedTree } from '#services/unlocked_snapshot'

type PortraitRow = Pick<Portrait, 'personId' | 'sha256' | 'width' | 'height'>

/** The portraits of the people a served snapshot may show, decided again on each request. */
@inject()
export class ShownPortraits {
  constructor(private readonly persons: ServedPersons) {}

  async list(served: ServedTree): Promise<PortraitEntry[]> {
    const persons = await this.persons.of(served.snapshot)
    const conditions = conditionsOf(served)
    // Rows and not models: there may be thousands.
    const rows: PortraitRow[] = await db
      .from('portraits')
      .where('tree_id', served.tree.id)
      .orderBy('person_id')
      .select('person_id as personId', 'sha256', 'width', 'height')
    return rows
      .filter(({ personId }) => mayShowPortrait(persons.get(personId), conditions))
      .map(({ personId, sha256, width, height }) => ({
        personId,
        version: portraitVersion(sha256),
        width,
        height,
      }))
  }

  /** Takes the same steps for a portrait that is hidden and for one that does not exist. */
  async find(served: ServedTree, personId: string): Promise<Portrait | null> {
    const persons = await this.persons.of(served.snapshot)
    const portrait = await Portrait.query()
      .where('tree_id', served.tree.id)
      .where('person_id', personId)
      .first()
    return mayShowPortrait(persons.get(personId), conditionsOf(served)) ? portrait : null
  }
}

/** 64 bits of the hash: enough to tell the images of one person apart. */
export function portraitVersion(sha256: string): string {
  return sha256.slice(0, 16)
}

function conditionsOf({ tree, snapshot }: ServedTree): PortraitConditions {
  return {
    tree: tree.livingPolicy,
    snapshot: snapshot.livingPolicy,
    livingPortraitsShown: tree.livingPortraitsShown,
  }
}
