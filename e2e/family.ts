import { dirname, join } from 'node:path'

function setting(name: string): string {
  const value = process.env[name]
  if (!value) throw new Error(`Run the suite through scripts/e2e.sh: ${name} is not set.`)
  return value
}

/** The invented family scripts/e2e.sh imports (see write-tree-document.mjs). */
export const FAMILY = {
  name: setting('E2E_TREE_NAME'),
  path: `/t/${setting('E2E_TREE_SLUG')}`,
  api: `/api/v1/trees/${setting('E2E_TREE_SLUG')}`,
  passphrase: setting('TREE_PASSPHRASE'),
}

/** The family whose names look like `{{name}}` (see write-braces-document.mjs). */
export const BRACES = {
  path: `/t/${setting('E2E_BRACES_SLUG')}`,
  passphrase: setting('TREE_PASSPHRASE'),
}

/** Cookies of a device that already entered the tree, written by `unlock.setup.ts`. */
export const UNLOCKED_STATE = join(dirname(setting('DB_PATH')), 'unlocked.json')
