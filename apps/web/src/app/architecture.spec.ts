import { readFileSync, readdirSync } from 'node:fs'
import { join, posix, sep } from 'node:path'
import { appSources, type AppSource } from '../testing/app-sources'
import { hardcodedCopy, styleViolations, templatesOf } from '../testing/feature-style-rules'

const webRoot = process.cwd()
const sources = appSources()

/** The files that may hold raw colours: the tokens, and the manifest that copies one. */
const COLOUR_FILES = ['src/tokens.css', 'public/manifest.webmanifest']

const isFeature = ({ path }: AppSource) => /^(?:features|layouts)\/|^app\.ts$/.test(path)

const importsOf = ({ text }: AppSource) =>
  [...text.matchAll(/(?:from\s+|import\(\s*|import\s+)['"]([^'"]+)['"]/g)].map((match) => match[1])

/** Import target relative to src/app; a package keeps its name. */
const target = (source: AppSource, specifier: string) =>
  specifier.startsWith('.') ? posix.join(posix.dirname(source.path), specifier) : specifier

const feature = (inline: string): AppSource => ({
  path: 'features/probe/probe.page.ts',
  text: inline,
})

describe('architecture', () => {
  it('test_features_do_not_declare_styles', () => {
    const features = sources.filter(isFeature)

    expect(features.length).toBeGreaterThan(2)
    expect(
      features.flatMap((source) => styleViolations(source).map((v) => `${source.path}: ${v}`))
    ).toEqual([])
  })

  it.each([
    ['component styles', '@Component({ styles: `:host { color: red }`, template: `` })'],
    ['component styles', "@Component({ styleUrl: './probe.css', template: `` })"],
    ['host class or style', "@Component({ host: { class: 'p-4' }, template: `` })"],
    ['class attribute', '@Component({ template: `<p class="p-4"></p>` })'],
    ['class attribute', '@Component({ template: `<p [class.active]="on()"></p>` })'],
    ['inline style', '@Component({ template: `<p style="color: red"></p>` })'],
    ['inline style', '@Component({ template: `<p [style.color]="c()"></p>` })'],
    ['raw button', '@Component({ template: `<button type="button"></button>` })'],
    ['raw control or image', '@Component({ template: `<input />` })'],
  ])('test_style_rule_catches_%s: %s', (violation, text) => {
    expect(styleViolations(feature(text))).toEqual([violation])
  })

  it('test_style_rule_accepts_ui_kit_components', () => {
    const text =
      '@Component({ template: `<rt-stack><button rt-button type="button">x</button></rt-stack>` })'

    expect(styleViolations(feature(text))).toEqual([])
  })

  it('test_templates_hold_no_hardcoded_copy', () => {
    const offenders = sources.flatMap((source) =>
      templatesOf(source)
        .flatMap(hardcodedCopy)
        .map((text) => `${source.path}: ${text}`)
    )

    expect(offenders).toEqual([])
    expect(hardcodedCopy('<p>Hello</p>')).toEqual(['Hello'])
    expect(hardcodedCopy('<nav aria-label="Main"></nav>')).toEqual(['Main'])
    expect(hardcodedCopy("@if (a() > 1) {\n<p>{{ 'a.b' | transloco }}</p>\n} @else {\n}")).toEqual(
      []
    )
  })

  it('test_no_raw_colour_outside_the_token_file', () => {
    const colour = /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b|\b(?:rgba?|hsla?|oklch)\(/i
    const files = ['src', 'public'].flatMap((folder) =>
      readdirSync(join(webRoot, folder), { recursive: true, encoding: 'utf8' })
        .map((path) => join(folder, path).split(sep).join('/'))
        .filter((path) => /\.(ts|html|css|js|json|svg|webmanifest)$/.test(path))
        .filter((path) => !path.endsWith('.spec.ts'))
    )
    const offenders = files
      .filter((path) => !COLOUR_FILES.includes(path))
      .filter((path) => colour.test(readFileSync(join(webRoot, path), 'utf8')))

    expect(files).toContain('src/styles.css')
    expect(colour.test(readFileSync(join(webRoot, 'src/tokens.css'), 'utf8'))).toBe(true)
    expect(offenders).toEqual([])
  })

  it('test_features_never_import_other_features', () => {
    const featureOf = (path: string) => /^features\/([^/]+)/.exec(path)?.[1]
    const offenders = sources.flatMap((source) =>
      importsOf(source)
        .map((specifier) => target(source, specifier))
        .filter((path) => {
          const own = featureOf(source.path)
          return own !== undefined && featureOf(path) !== undefined && featureOf(path) !== own
        })
        .map((path) => `${source.path} -> ${path}`)
    )

    expect(offenders).toEqual([])
  })

  it('test_domain_is_pure', () => {
    const domain = sources.filter(({ path }) => path.startsWith('domain/'))
    const offenders = domain.flatMap((source) =>
      importsOf(source)
        .map((specifier) => target(source, specifier))
        .filter((path) => !path.startsWith('domain/') && path !== '@monkiroots/shared')
        .map((path) => `${source.path} -> ${path}`)
    )

    expect(domain.length).toBeGreaterThan(0)
    expect(offenders).toEqual([])
  })

  it('test_ui_kit_knows_nothing_of_the_app', () => {
    const offenders = sources
      .filter(({ path }) => path.startsWith('shared/ui/'))
      .flatMap((source) =>
        importsOf(source)
          .map((specifier) => target(source, specifier))
          .filter((path) => !path.startsWith('shared/ui/') && !path.startsWith('@angular/'))
          .map((path) => `${source.path} -> ${path}`)
      )

    expect(offenders).toEqual([])
  })
})
