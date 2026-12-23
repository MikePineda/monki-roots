import { readFileSync, readdirSync } from 'node:fs'
import { join, posix, sep } from 'node:path'
import { appSources, type AppSource } from '../testing/app-sources'
import {
  hardcodedCopy,
  styleViolations,
  templatesOf,
  tokenViolations,
} from '../testing/feature-style-rules'

const webRoot = process.cwd()
const sources = appSources()

/** The files that may hold raw colours: the tokens, and the manifest that copies one. */
const COLOUR_FILES = ['src/tokens.css', 'public/manifest.webmanifest']

/** Holds the patterns of the token rule, so it matches itself. */
const RULE_FILE = 'src/testing/feature-style-rules.ts'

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
    for (const component of ['rt-list-row', 'rt-person-chip']) {
      const row = `@Component({ template: \`<button ${component} type="button"></button>\` })`
      expect(styleViolations(feature(row))).toEqual([])
    }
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

  it('test_nested_markup_cannot_hide_a_style_from_the_rules', () => {
    // Removing the inner comment once leaves the outer one, or a new tag, behind.
    expect(hardcodedCopy('<!<!-- -->-- <p>x</p> -->Hidden')).toContain('Hidden')
    for (const text of [
      '<!-<!-- -->- note --><p>Shown</p>',
      '<!--<!-- a -->--><p>Shown</p>',
      '<<p>p>Shown</<p>p>',
    ]) {
      expect(hardcodedCopy(text).join(' '), text).not.toMatch(/<|-->|<!--/)
      expect(hardcodedCopy(text).join(' '), text).toContain('Shown')
    }
    // Interpolation that holds markup, and markup that holds interpolation.
    expect(hardcodedCopy("<p>{{ '<b>' }}Shown</p>")).toEqual(['Shown'])
    expect(
      styleViolations(feature('@Component({ template: `<<!-- -->style>p{}</style>` })'))
    ).toEqual(['style element'])
    expect(
      styleViolations(feature('@Component({ template: `<p <!-- -->class="p-4"></p>` })'))
    ).toEqual(['class attribute'])
  })

  it('test_no_raw_colour_font_or_pixel_font_size_outside_the_token_file', () => {
    const files = ['src', 'public'].flatMap((folder) =>
      readdirSync(join(webRoot, folder), { recursive: true, encoding: 'utf8' })
        .map((path) => join(folder, path).split(sep).join('/'))
        .filter((path) => /\.(ts|html|css|js|json|svg|webmanifest)$/.test(path))
        .filter((path) => !path.endsWith('.spec.ts') && path !== RULE_FILE)
    )
    const offenders = files
      .filter((path) => !COLOUR_FILES.includes(path))
      .flatMap((path) =>
        tokenViolations(readFileSync(join(webRoot, path), 'utf8')).map((v) => `${path}: ${v}`)
      )

    expect(files).toContain('src/styles.css')
    expect(files).toContain('public/sprite/icons.svg')
    expect(tokenViolations(readFileSync(join(webRoot, 'src/tokens.css'), 'utf8'))).toContain(
      'raw colour'
    )
    expect(offenders).toEqual([])
  })

  it.each([
    ['raw colour', 'p { color: #9e2a22 }'],
    ['raw colour', '<p class="bg-[rgb(0_0_0)]"></p>'],
    ['raw colour', 'p { border: 1px solid red }'],
    ['raw colour', '<path fill="white" />'],
    ['font family', "p { font-family: 'Georgia' }"],
    ['font family', '<p class="font-[Georgia]"></p>'],
    ['pixel font size', 'p { font-size: 17px }'],
    ['pixel font size', 'p { font: 400 17px/26px var(--family-sans) }'],
    ['pixel font size', '<p class="text-[17px]"></p>'],
  ])('test_token_rule_catches_%s: %s', (violation, text) => {
    expect(tokenViolations(text)).toEqual([violation])
  })

  it('test_token_rule_accepts_tokens', () => {
    const text = 'p { color: var(--ink-1); font: var(--type-body); border: 1px solid currentColor }'

    expect(tokenViolations(text)).toEqual([])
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
