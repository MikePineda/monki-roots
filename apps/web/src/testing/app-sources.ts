import { readFileSync, readdirSync } from 'node:fs'
import { join, sep } from 'node:path'

export interface AppSource {
  /** Path relative to src/app, or to src of the shared package, with forward slashes. */
  path: string
  text: string
}

/** Where the domain is that the server uses too. */
export const SHARED_ROOT = join(process.cwd(), '../../packages/shared/src')

/** Every shipped TypeScript and HTML file under src/app (specs left out). */
export function appSources(): AppSource[] {
  return sourcesUnder(join(process.cwd(), 'src/app'))
}

/** Every file of the shared domain: `domain/explorer/person_sheet.ts`. */
export function sharedDomainSources(): AppSource[] {
  return sourcesUnder(SHARED_ROOT).filter(({ path }) => path.startsWith('domain/'))
}

function sourcesUnder(root: string): AppSource[] {
  return readdirSync(root, { recursive: true, encoding: 'utf8' })
    .filter((path) => /\.(ts|html)$/.test(path) && !/\.(spec|test)\.ts$/.test(path))
    .map((path) => ({
      path: path.split(sep).join('/'),
      text: readFileSync(join(root, path), 'utf8'),
    }))
}
