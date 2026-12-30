import { randomUUID } from 'node:crypto'
import { dirname, join } from 'node:path'
import { ace } from './owner_commands.ts'

/** The first person of every synthetic tree. */
export const ROOT_PERSON = 'S000001'

function setting(name: string): string {
  const value = process.env[name]
  if (!value) throw new Error(`Run the suite through scripts/e2e.sh: ${name} is not set.`)
  return value
}

/** A tree of the run: where it is, and what opens it. */
export interface Family {
  path: string
  api: string
  passphrase: string
  /** Where a device keeps who looks at it, or that it said "not now". */
  viewerKey: string
}

const familyOf = (slug: string): Family => ({
  ...{ path: `/t/${slug}`, api: `/api/v1/trees/${slug}` },
  ...{ passphrase: setting('TREE_PASSPHRASE'), viewerKey: `monkiroots:viewer:${slug}` },
})

/** The invented family scripts/e2e.sh imports (see write-tree-document.mjs). */
export const FAMILY = { name: setting('E2E_TREE_NAME'), ...familyOf(setting('E2E_TREE_SLUG')) }

/** The family whose names look like `{{name}}` (see write-braces-document.mjs). */
export const BRACES = {
  path: `/t/${setting('E2E_BRACES_SLUG')}`,
  passphrase: setting('TREE_PASSPHRASE'),
}

/**
 * The same family in a tree of its own, made now, where a journey fills the inbox of whoever
 * keeps it. Every try has another: a retry would find the notes of the one before, and what
 * waits for a keeper shows on every page of theirs.
 */
export async function inboxFamily(project: string): Promise<Family> {
  const slug = `${setting('E2E_INBOX_SLUG')}-${project}-${randomUUID().slice(0, 8)}`
  await ace('tree:create', slug, `--name=${FAMILY.name}`, `--root=${ROOT_PERSON}`)
  await ace('tree:import', slug, join(dirname(setting('DB_PATH')), 'family.json'))
  return familyOf(slug)
}

/** The same family once more for each project (`testInfo.project.name`), which relatives come into by a link. */
export const entryFamily = (project: string): Family =>
  familyOf(`${setting('E2E_ENTRY_SLUG')}-${project}`)

/** Where a device keeps who looks at the family tree, or that it said "not now". */
export const VIEWER_KEY = FAMILY.viewerKey

/** Where a device keeps that the tour of the family tree was taken or turned down. */
export const TOUR_KEY = `monkiroots:tour:${setting('E2E_TREE_SLUG')}`

/**
 * A device that already entered the tree and said "not now" when it was asked who it is, so
 * a journey about something else starts on its page: its cookies and what it remembers,
 * written by `unlock.setup.ts`.
 */
export const UNLOCKED_STATE = join(dirname(setting('DB_PATH')), 'unlocked.json')

/** The same cookies on a device that was never asked who it is: the tree asks first. */
export const FIRST_VISIT_STATE = join(dirname(setting('DB_PATH')), 'first-visit.json')

/** The device of whoever keeps `entryFamily`, unlocked once like the others. */
export const entryKeeperState = (project: string): string =>
  join(dirname(setting('DB_PATH')), `entry-keeper-${project}.json`)
