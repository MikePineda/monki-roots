import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { Generator, type Config } from '@angular/service-worker/config'
import { appSources } from '../../../testing/app-sources'

interface WorkerManifest {
  navigationUrls: { positive: boolean; regex: string }[]
  assetGroups: { urls: string[]; patterns: string[] }[]
  dataGroups: unknown[]
}

describe('where a tree is kept', () => {
  it('test_the_service_worker_never_caches_the_api', async () => {
    const config = JSON.parse(
      readFileSync(join(process.cwd(), 'ngsw-config.json'), 'utf8')
    ) as Config
    const generator = new Generator(
      {
        list: async () => ['/index.html', '/main.js', '/i18n/es.json', '/icons/icon.png'],
        read: async () => '',
        hash: async () => 'hash',
        write: async () => undefined,
      },
      '/'
    )
    const manifest = (await generator.process(config)) as WorkerManifest
    expect(manifest.assetGroups.flatMap(({ urls }) => urls)).toContain('/main.js')

    for (const url of ['/api/health', '/api/v1/trees/family/snapshot', '/api/v1/trees/a.svg']) {
      const cachedBy = manifest.assetGroups.filter(
        ({ urls, patterns }) =>
          urls.includes(url) || patterns.some((pattern) => new RegExp(pattern).test(url))
      )
      const isAppPage = manifest.navigationUrls.reduce(
        (matches, { positive, regex }) => (new RegExp(regex).test(url) ? positive : matches),
        false
      )
      expect(cachedBy, url).toEqual([])
      expect(isAppPage, url).toBe(false)
    }
    expect(manifest.dataGroups).toEqual([])
  })

  it('test_a_tree_is_written_to_the_snapshot_cache_and_the_viewer_key_only', () => {
    const storage = /\b(?:indexedDB|localStorage|sessionStorage|caches|cookie|console|navigator)\b/
    const writers = appSources()
      .filter(({ path }) => /^(?:core|domain)\/tree\//.test(path) && !path.endsWith('.spec.ts'))
      .filter(({ text }) => storage.test(text.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')))
      .map(({ path }) => path)

    expect(writers.sort()).toEqual([
      'core/tree/indexed_db_snapshot_cache.ts',
      'core/tree/viewer.storage.ts',
    ])
  })
})
