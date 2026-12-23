import { basename, dirname, join, resolve } from 'node:path'

/**
 * Where the images of a database are: next to it, so the same volume and the same
 * backup hold both, and under its name, because the trees of every database are
 * numbered from 1.
 */
export function portraitsFolder(appRoot: string, dbPath: string): string {
  const file = resolve(appRoot, dbPath)
  return join(dirname(file), 'portraits', basename(file))
}
