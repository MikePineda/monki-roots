import { readFileSync, readdirSync } from 'node:fs'
import { join, sep } from 'node:path'

export interface AppSource {
  /** Path relative to src/app, with forward slashes. */
  path: string
  text: string
}

/** Every shipped TypeScript and HTML file under src/app (specs left out). */
export function appSources(): AppSource[] {
  const root = join(process.cwd(), 'src/app')
  return readdirSync(root, { recursive: true, encoding: 'utf8' })
    .filter((path) => /\.(ts|html)$/.test(path) && !path.endsWith('.spec.ts'))
    .map((path) => ({
      path: path.split(sep).join('/'),
      text: readFileSync(join(root, path), 'utf8'),
    }))
}
