import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { Generator, type Config } from '@angular/service-worker/config'

const webRoot = process.cwd()
const read = (path: string) => readFileSync(join(webRoot, path), 'utf8')

interface Manifest {
  display: string
  start_url: string
  theme_color: string
  background_color: string
  icons: { src: string; sizes: string; purpose: string }[]
}

interface WorkerConfig {
  navigationUrls: string[]
  assetGroups: { name: string; installMode: string; resources: { files: string[] } }[]
  dataGroups?: unknown[]
}

describe('PWA', () => {
  const manifest = JSON.parse(read('public/manifest.webmanifest')) as Manifest
  const worker = JSON.parse(read('ngsw-config.json')) as WorkerConfig

  it('test_manifest_makes_the_app_installable', () => {
    const icons = manifest.icons.map((icon) => `${icon.sizes} ${icon.purpose}`)

    expect(manifest.display).toBe('standalone')
    expect(manifest.start_url).toBe('/')
    expect(icons).toEqual(['192x192 any', '512x512 any', '512x512 maskable'])
    for (const { src } of manifest.icons) {
      expect(existsSync(join(webRoot, 'public', src)), src).toBe(true)
    }
    expect(read('src/index.html')).toContain('rel="manifest"')
  })

  it('test_manifest_colours_match_the_light_page_surface', () => {
    const surface = /--surface-0: light-dark\((#[0-9a-f]{6}),/.exec(read('src/tokens.css'))?.[1]

    expect(manifest.theme_color).toBe(surface)
    expect(manifest.background_color).toBe(surface)
  })

  it('test_service_worker_never_caches_the_api', () => {
    expect(worker.dataGroups ?? []).toEqual([])
    expect(worker.navigationUrls).toContain('!/api/**')
  })

  it('test_service_worker_never_caches_a_portrait', async () => {
    // As the build does it: what the worker keeps is this list of files, and patterns of addresses.
    const files = ['/index.html', '/icons/icon-192.png']
    const built = (await new Generator(
      {
        list: async () => files,
        read: async () => '',
        hash: async () => 'hash',
        write: async () => undefined,
      },
      '/'
    ).process(worker as unknown as Config)) as unknown as {
      assetGroups: { urls: string[]; patterns: string[] }[]
      dataGroups: unknown[]
    }

    expect(built.assetGroups.flatMap(({ urls }) => urls)).toEqual(files)
    // A pattern would also match answers that no build has, such as an image of the API.
    expect(built.assetGroups.flatMap(({ patterns }) => patterns)).toEqual([])
    expect(built.dataGroups).toEqual([])
  })

  it('test_service_worker_prefetches_the_shell_and_the_catalogs', () => {
    const shell = worker.assetGroups.find((group) => group.name === 'app')

    expect(shell?.installMode).toBe('prefetch')
    expect(shell?.resources.files).toEqual(
      expect.arrayContaining(['/index.html', '/*.js', '/*.css', '/i18n/*.json', '/sprite/*.svg'])
    )
  })

  it('test_service_worker_keeps_the_history_catalogs_once_they_are_used', () => {
    const group = worker.assetGroups.find(({ resources }) =>
      resources.files.includes('/content/**/*.json')
    )

    expect(group?.installMode).toBe('lazy')
  })

  it('test_service_worker_keeps_the_world_map_once_it_is_used_and_not_before', () => {
    const groups = worker.assetGroups.filter(({ resources }) =>
      resources.files.some((pattern) => pattern.startsWith('/geo/'))
    )

    expect(groups.map(({ installMode }) => installMode)).toEqual(['lazy'])
    expect(read('public/geo/LICENSE')).toContain('Permission to use, copy, modify')
  })

  it('test_fonts_are_self_hosted_with_their_licences', () => {
    const urls = [...read('src/tokens.css').matchAll(/url\('([^']+)'\)/g)].map((match) => match[1])

    expect(urls.length).toBeGreaterThan(0)
    for (const url of urls) {
      expect(url).toMatch(/^\/fonts\/[\w-]+\.woff2$/)
      expect(existsSync(join(webRoot, 'public', url)), url).toBe(true)
    }
    for (const font of ['libre-caslon-condensed', 'source-sans-3']) {
      expect(read(`public/fonts/OFL-${font}.txt`)).toContain('SIL OPEN FONT LICENSE Version 1.1')
    }
  })

  it('test_every_font_swaps_in_and_the_latin_ones_work_offline', () => {
    const faces = read('src/tokens.css').match(/@font-face \{[^}]+\}/g) ?? []
    const shell = worker.assetGroups.find((group) => group.name === 'app')

    expect(faces.length).toBeGreaterThan(0)
    expect(faces.filter((face) => !face.includes('font-display: swap'))).toEqual([])
    expect(shell?.resources.files).toContain('/fonts/*-latin-wght-*.woff2')
  })

  it('test_reduced_motion_turns_every_motion_token_off', () => {
    const css = read('src/tokens.css')
    const [normal, reduced] = css.split('@media (prefers-reduced-motion: reduce)')
    const tokens = (text: string) => [...text.matchAll(/--motion-[\w-]+/g)].map(([name]) => name)

    expect(tokens(normal).length).toBeGreaterThan(0)
    expect(tokens(reduced)).toEqual(tokens(normal))
    expect(reduced.match(/--motion-[\w-]+: 0ms;/g)).toHaveLength(tokens(normal).length)
  })
})
