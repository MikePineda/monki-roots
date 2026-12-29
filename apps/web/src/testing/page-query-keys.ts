import type { AppSource } from './app-sources'

/**
 * `file: key` for every key of the query that a page writes in its address: each page has
 * an `…_address.ts` with an interface `…Query`. The address of an invitation is not a page's.
 */
export function pageQueryKeys(sources: AppSource[]): string[] {
  return sources
    .filter(({ path }) => /_address\.ts$/.test(path) && !path.startsWith('domain/invitation/'))
    .flatMap(({ path, text }) =>
      [...text.matchAll(/interface \w+Query \{([^}]*)\}/g)].flatMap(([, body]) =>
        [...body.matchAll(/^\s*(\w+)\??:/gm)].map(([, key]) => `${path}: ${key}`)
      )
    )
}
