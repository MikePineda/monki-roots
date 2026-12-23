import { posix } from 'node:path'
import { appSources } from '../../../testing/app-sources'

const sources = new Map(appSources().map(({ path, text }) => [path, text]))

/** Static imports only: `import type` is erased, and `import()` is another chunk. */
const STATIC_IMPORT =
  /^(?:import|export)\s+(?!type\b)(?:([\w\s{},*$]*?)\s*from\s+)?['"]([^'"]+)['"]/gm

/** What the browser downloads together with `entry`, and what it takes from the shared package. */
function downloadedWith(entry: string) {
  const files = new Set<string>()
  const shared = new Set<string>()
  const queue = [entry]
  for (const path of queue) {
    if (files.has(path)) continue
    files.add(path)
    const text = sources.get(path)
    expect(text, path).toBeDefined()
    for (const [, names, specifier] of text!.matchAll(STATIC_IMPORT)) {
      if (specifier.startsWith('.')) {
        queue.push(`${posix.join(posix.dirname(path), specifier)}.ts`)
      } else if (specifier === '@monkiroots/shared') {
        for (const name of (names ?? '').replace(/[{}]/g, '').split(',')) {
          if (name.trim() !== '' && !name.trim().startsWith('type ')) shared.add(name.trim())
        }
      }
    }
  }
  return { files: [...files], shared: [...shared] }
}

describe('lazy loading of the tree', () => {
  it('test_tree_code_is_not_in_the_initial_bundle', () => {
    // src/main.ts starts these two.
    for (const entry of ['app.config.ts', 'app.ts']) {
      const { files, shared } = downloadedWith(entry)

      expect(files.filter((path) => path.includes('/tree/'))).toEqual([])
      expect(shared).toEqual([])
    }
    expect(downloadedWith('app.config.ts').files).toContain('app.routes.ts')
  })

  it('test_the_geometry_is_not_in_the_initial_bundle', () => {
    for (const entry of ['app.config.ts', 'app.ts']) {
      const { files } = downloadedWith(entry)

      expect(files.filter((path) => /world|features\/map|origins/.test(path))).toEqual([])
    }
    // It is a file of its own, asked for by the page. In a script the service worker would take it at once.
    const page = downloadedWith('features/map/map.page.ts').files
    expect(page).toContain('core/world/world_map.client.ts')
    expect(sources.get('core/world/world_map.client.ts')).toContain("fetch('/geo/world.json')")
    const importers = [...sources].filter(([, text]) => /import\b[^\n]*world\.json/.test(text))
    expect(importers).toEqual([])
  })

  it('test_the_store_leaves_the_genealogy_code_to_the_worker', () => {
    const page = downloadedWith('core/tree/tree.store.ts')
    const worker = downloadedWith('core/tree/tree.worker.ts')

    expect(page.shared).toEqual(['API_PREFIX'])
    expect(page.files).not.toContain('core/tree/tree_query_engine.ts')
    expect(worker.files).toContain('core/tree/tree_query_engine.ts')
    expect(worker.shared).toContain('buildTreeGraph')
  })

  it('test_the_worker_is_created_in_the_form_the_bundler_recognises', () => {
    expect(sources.get('core/tree/tree_engine.loader.ts')).toContain(
      "new Worker(new URL('./tree.worker', import.meta.url), { type: 'module' })"
    )
  })
})
