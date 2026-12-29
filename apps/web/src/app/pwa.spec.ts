import { existsSync, readdirSync, readFileSync } from 'node:fs'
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

  /** The `@font-face` rules of the token file: family, style and file. */
  const faces = (read('src/tokens.css').match(/@font-face \{[^}]+\}/g) ?? []).map((face) => ({
    face,
    family: /font-family: '([^']+)'/.exec(face)?.[1] ?? '',
    italic: face.includes('font-style: italic'),
    url: /url\('([^']+)'\)/.exec(face)?.[1] ?? '',
  }))
  const fontFiles = readdirSync(join(webRoot, 'public/fonts'))
  /** A pattern of the worker's configuration: `*` stays inside a folder, `(a|b)` is a choice. */
  const matches = (pattern: string, url: string) =>
    new RegExp(
      `^${pattern
        .split('**')
        .map((part) => part.split('*').map(escape).join('[^/]*'))
        .join('.*')}$`
    ).test(url)
  const escape = (text: string) => text.replace(/[.+?^${}[\]\\]/g, '\\$&')
  const keptBy = (group: string, url: string) =>
    worker.assetGroups
      .find(({ name }) => name === group)!
      .resources.files.some((pattern) => matches(pattern, url))

  it('test_fonts_are_self_hosted_with_their_licences', () => {
    expect(faces.length).toBeGreaterThan(0)
    for (const { url } of faces) {
      expect(url).toMatch(/^\/fonts\/[\w-]+\.woff2$/)
      expect(existsSync(join(webRoot, 'public', url)), url).toBe(true)
    }
    const families = [...new Set(faces.map(({ family }) => family))]
    expect(families).toEqual(['Fraunces', 'Nunito Sans', 'Libre Caslon Condensed', 'Source Sans 3'])
    for (const family of families) {
      const licence = `OFL-${family.toLowerCase().replaceAll(' ', '-')}.txt`
      expect(fontFiles, family).toContain(licence)
      expect(read(`public/fonts/${licence}`)).toContain('SIL OPEN FONT LICENSE Version 1.1')
    }
  })

  it('test_the_fonts_folder_holds_only_what_a_face_uses_and_its_licence', () => {
    const used = faces.map(({ url }) => url.replace('/fonts/', ''))

    expect(fontFiles.filter((file) => file.endsWith('.woff2')).sort()).toEqual([...used].sort())
    expect(fontFiles.filter((file) => !file.endsWith('.woff2'))).toHaveLength(4)
  })

  it('test_the_app_is_set_in_fraunces_and_nunito_sans', () => {
    const tokens = read('src/tokens.css')

    expect(tokens).toMatch(/--family-serif: 'Fraunces', Georgia, serif;/)
    expect(tokens).toMatch(/--family-sans: 'Nunito Sans', 'Segoe UI', system-ui, sans-serif;/)
    // Legendary names are italic: a real one, not a slanted roman.
    expect(faces.filter(({ italic }) => italic).map(({ family }) => family)).toEqual([
      'Fraunces',
      'Fraunces',
    ])
  })

  it('test_fraunces_is_soft_and_never_wonky_in_every_style_that_uses_it', () => {
    const tokens = read('src/tokens.css')
    // The file's own default is the other way round: sharp, with leaning letters.
    expect(tokens).toMatch(/--family-serif-axes: 'SOFT' 100, 'WONK' 0;/)
    const serif = (name: string) =>
      new RegExp(`--type-${name}: [^;]*var\\(--family-serif\\)`).test(tokens)
    const styles = [...read('src/styles.css').matchAll(/^ {2}\.type-([\w-]+) \{([^}]+)\}/gm)].map(
      ([, name, rules]) => ({ name, rules: rules.split(';').map((rule) => rule.trim()) })
    )

    expect(styles.filter(({ name }) => serif(name)).length).toBeGreaterThan(7)
    for (const { name, rules } of styles) {
      // `font` resets the axes, so they are said after it and never before.
      const axes = rules.indexOf('font-variation-settings: var(--family-serif-axes)')
      expect(axes > rules.indexOf(`font: var(--type-${name})`), name).toBe(serif(name))
      expect(axes === -1, name).toBe(!serif(name))
    }
  })

  it('test_a_share_card_keeps_its_own_two_families', () => {
    const tokens = read('src/tokens.css')

    expect(tokens).toMatch(/--family-card-serif: 'Libre Caslon Condensed', /)
    expect(tokens).toMatch(/--family-card-sans: 'Source Sans 3', /)
  })

  it('test_every_font_swaps_in_and_the_latin_ones_work_offline', () => {
    expect(faces.filter(({ face }) => !face.includes('font-display: swap'))).toEqual([])
    const latin = faces.filter(({ url }) => !url.includes('-latin-ext-'))

    expect(latin.length).toBe(faces.length / 2)
    expect(latin.filter(({ url }) => !keptBy('app', url))).toEqual([])
  })

  it('test_latin_extended_is_fetched_only_when_a_name_needs_it', () => {
    const extended = faces.filter(({ url }) => url.includes('-latin-ext-'))

    expect(extended.length).toBeGreaterThan(0)
    expect(extended.filter(({ url }) => keptBy('app', url))).toEqual([])
    expect(extended.filter(({ url }) => !keptBy('assets', url))).toEqual([])
    expect(extended.filter(({ face }) => !face.includes('unicode-range'))).toEqual([])
  })

  it('test_the_first_paint_asks_for_the_two_fonts_of_the_page_and_no_other', () => {
    const preloaded = [...read('src/index.html').matchAll(/<link\s[^>]*rel="preload"[^>]*>/g)].map(
      ([link]) => link
    )

    expect(preloaded.map((link) => /href="([^"]+)"/.exec(link)?.[1])).toEqual([
      '/fonts/fraunces-latin-full-normal.woff2',
      '/fonts/nunito-sans-latin-opsz-normal.woff2',
    ])
    for (const link of preloaded) {
      expect(link).toContain('as="font"')
      expect(link).toContain('type="font/woff2"')
      expect(link).toContain('crossorigin')
    }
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
