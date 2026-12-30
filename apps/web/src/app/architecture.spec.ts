import { readFileSync, readdirSync } from 'node:fs'
import { join, posix, sep } from 'node:path'
import { readsCorrections, readsPlaces } from '@monkiroots/shared/testing'
import {
  appSources,
  SHARED_ROOT,
  sharedDomainSources,
  type AppSource,
} from '../testing/app-sources'
import {
  hardcodedCopy,
  styleViolations,
  templatesOf,
  tokenViolations,
} from '../testing/feature-style-rules'
import { lifeEventViolations } from '../testing/life-event-rules'
import { pageQueryKeys } from '../testing/page-query-keys'
import { yearViolations } from '../testing/person-year-rules'
import { readTypeScript } from '../testing/typescript-source'
import { INVITATION_KEYS } from './domain/invitation/invitation_address'

const webRoot = process.cwd()
const sources = appSources()

/** The files that may hold raw colours: the tokens, and the manifest that copies one. */
const COLOUR_FILES = ['src/tokens.css', 'public/manifest.webmanifest']

/** Holds the patterns of the token rule, so it matches itself. */
const RULE_FILE = 'src/testing/feature-style-rules.ts'

const isFeature = ({ path }: AppSource) => /^(?:features|layouts)\/|^app\.ts$/.test(path)

const importsOf = ({ text }: AppSource) => readTypeScript(text).imports

/** Import target relative to src/app; a package keeps its name. */
const target = (source: AppSource, specifier: string) =>
  specifier.startsWith('.') ? posix.join(posix.dirname(source.path), specifier) : specifier

const feature = (inline: string): AppSource => ({
  path: 'features/probe/probe.page.ts',
  text: inline,
})

/** `file -> import` for every import of the files that `isForbidden` refuses. */
const forbiddenImports = (
  files: AppSource[],
  isForbidden: (path: string, source: AppSource) => boolean
) =>
  files.flatMap((source) =>
    importsOf(source)
      .map((specifier) => target(source, specifier))
      .filter((path) => isForbidden(path, source))
      .map((path) => `${source.path} -> ${path}`)
  )

const featureOf = (path: string) => /^features\/([^/]+)/.exec(path)?.[1]

const crossFeatureImports = (files: AppSource[]) =>
  forbiddenImports(files, (path, source) => {
    const own = featureOf(source.path)
    return own !== undefined && featureOf(path) !== undefined && featureOf(path) !== own
  })

const impureDomainImports = (files: AppSource[]) =>
  forbiddenImports(
    files.filter(({ path }) => path.startsWith('domain/')),
    (path) => !path.startsWith('domain/') && path !== '@monkiroots/shared'
  )

const appImportsOfTheKit = (files: AppSource[]) =>
  forbiddenImports(
    files.filter(({ path }) => path.startsWith('shared/ui/')),
    (path) => !path.startsWith('shared/ui/') && !path.startsWith('@angular/')
  )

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
    // The same rules, written in ways a pattern reads wrong.
    ['component styles', "@Component({ 'styles' : [CSS], template: `` })"],
    ['host class or style', "@Component({ host: { '[class.on]' : 'on()' }, template: `` })"],
    ['host class or style', "@Component({ host: { '[style.color]': 'c()' }, template: `` })"],
    ['host class or style', `@Component({ template: "<rt-x [inputs]=\\"{ class: 'p-4' }\\" />" })`],
    ['class attribute', "@Component({ template: '<p>it\\'s</p><p CLASS=x></p>' })"],
    ['class attribute', '@Component({ template: `<tr [ngClass]="c()"></tr>` })'],
    ['class attribute', '@Component({ template: `@if (a()<b) {<p [attr.class]="c()"></p>}` })'],
    ['inline style', '@Component({ template: `<p title="a > b"\nSTYLE = "color: red"></p>` })'],
    [
      'inline style',
      '@Component({ template: `<ng-template><p [ngStyle]="s()"></p></ng-template>` })',
    ],
    ['style element', "@Component({ template: '<sty' + 'le>p{}</style>' })"],
    ['raw button', '@Component({ template: `<BUTTON title="> rt-button "></BUTTON>` })'],
    ['raw control or image', '@Component({ template: `<p title=">"></p><SVG></SVG>` })'],
    ['raw control or image', '@Component({ template: `<template><img alt=""></template>` })'],
  ])('test_style_rule_catches_%s: %s', (violation, text) => {
    expect(styleViolations(feature(text))).toEqual([violation])
  })

  it('test_style_rule_accepts_ui_kit_components', () => {
    const text =
      '@Component({ template: `<rt-stack><button rt-button type="button">x</button></rt-stack>` })'

    expect(styleViolations(feature(text))).toEqual([])
    for (const component of ['rt-list-row', 'rt-person-chip', 'rt-ranked-bar', 'rt-ranked-line']) {
      const row = `@Component({ template: \`<button ${component} type="button"></button>\` })`
      expect(styleViolations(feature(row))).toEqual([])
    }
  })

  it('test_style_rule_accepts_a_page_composed_of_the_layout_primitives', () => {
    const page = `@Component({ template: \`
      <rt-app-frame [skipLabel]="'frame.skip' | transloco">
        <rt-rail rtFrameRail />
        <rt-top-line rtFrameTopLine />
        <rt-stack fill>
          <rt-split kind="panel" [phone]="mode() === 'list' ? 'side' : 'main'">
            <rt-stage-frame />
            <rt-person-panel rtSplitSide />
          </rt-split>
          <rt-columns gap="cards" [count]="3"><section></section></rt-columns>
          <ul rt-columns><li></li></ul>
        </rt-stack>
        <rt-bottom-nav rtFrameNav />
      </rt-app-frame>
      <rt-first-visit-frame>
        <p rtFirstVisitName></p>
        <ng-template rtFirstVisitLanguage>
          <button rt-button type="button" variant="text"></button>
        </ng-template>
      </rt-first-visit-frame>\` })`

    expect(styleViolations(feature(page))).toEqual([])
  })

  it.each(['rt-app-frame', 'rt-split', 'rt-columns', 'rt-first-visit-frame'])(
    'test_a_feature_cannot_style_the_layout_primitive_%s',
    (primitive) => {
      const styled = (attribute: string) =>
        styleViolations(
          feature(`@Component({ template: \`<${primitive} ${attribute}></${primitive}>\` })`)
        )

      expect(styled('class="max-w-96 px-8"')).toEqual(['class attribute'])
      expect(styled('[class.wide]="wide()"')).toEqual(['class attribute'])
      expect(styled('style="width: 380px"')).toEqual(['inline style'])
      expect(styled('[style.grid-template-columns]="columns()"')).toEqual(['inline style'])
    }
  )

  it.each([
    'readonly desktop = innerWidth >= 1024',
    "readonly desktop = matchMedia('(min-width: 64rem)').matches",
    'readonly desktop = this.view.matchMedia(`(max-width: ${limit})`)',
    'readonly tall = window.innerHeight > 800',
  ])('test_a_feature_or_a_layout_never_asks_the_size_of_the_window: %s', (text) => {
    expect(
      styleViolations(feature(`@Component({ template: \`\` })\nclass Probe { ${text} }`))
    ).toEqual(['window size'])
    expect(
      styleViolations({ path: 'layouts/probe/probe.layout.ts', text: `class Probe { ${text} }` })
    ).toEqual(['window size'])
  })

  it('test_a_feature_may_ask_the_device_what_is_not_its_size', () => {
    const text = "class Probe { readonly still = matchMedia('(prefers-reduced-motion: reduce)') }"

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

  it('test_copy_rule_reads_text_and_attributes_of_any_spelling', () => {
    expect(hardcodedCopy('<P\nTITLE = Main >Hello</P >')).toEqual(['Main', 'Hello'])
    expect(hardcodedCopy('@for (a of b; track a) { <li>Hello</li> } @empty { None }')).toEqual([
      'Hello',
      'None',
    ])
    expect(hardcodedCopy('<!-- Hello --><p title="{{ a }}">{{ b }}, {{ c }}</p>')).toEqual(['a'])
  })

  it('test_nested_markup_cannot_hide_a_style_from_the_rules', () => {
    // Removing the inner comment once leaves the outer one, or a new tag, behind.
    expect(hardcodedCopy('<!<!-- -->-- <p>x</p> -->Hidden')).toContain('Hidden')
    for (const text of [
      '<!-<!-- -->- note --><p>Shown</p>',
      '<!--<!-- a -->--><p>Shown</p>',
      '<<p>p>Shown</<p>p>',
    ]) {
      for (const mark of ['<', '-->', '<!--']) {
        expect(hardcodedCopy(text).join(' '), text).not.toContain(mark)
      }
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

  it('test_a_style_tag_in_any_spelling_is_still_found', () => {
    const judge = (template: string) =>
      styleViolations({ path: 'features/probe/probe.page.html', text: template })

    for (const template of [
      '<STYLE>p{}</STYLE>',
      '<style\n>p{}</style>',
      '<style>p{}</style >',
      '<Style media="print">p{}</sTYLE\t\n bar>',
      '<style foo="</style>">p{}</style>',
      '<p title="a > b"></p><style>p{}</style>',
      '<!-- note --!><style>p{}</style>',
      '@if (a()<b) { <style>p{}</style> }',
    ]) {
      expect(judge(template), template).toEqual(['style element'])
    }
    for (const template of [
      '<!-- <style>p{}</style> -->',
      '<!--\n<STYLE>p{}</STYLE >\n--><p></p>',
      '<p title="<style>"></p>',
    ]) {
      expect(judge(template), template).toEqual([])
    }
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

  it('test_the_widths_where_the_layout_changes_are_two_names_of_the_token_file', () => {
    const tokens = readFileSync(join(webRoot, 'src/tokens.css'), 'utf8')
    const theme = /@theme static \{([^}]+)\}/.exec(tokens)?.[1] ?? ''

    // Theme values, so that Tailwind makes a variant of each; `static`, so that the root has them.
    expect(
      [...theme.matchAll(/--breakpoint-([\w-]+): ([\d.]+rem);/g)].map(([, ...at]) => at)
    ).toEqual([
      ['desktop', '64rem'],
      ['wide', '80rem'],
    ])
    // No other part of the app names a width of the window: only the kit follows these two.
    const followers = sources
      .filter(({ text }) => /\b(?:max-)?(?:desktop|wide):[a-z*[(-]/.test(text))
      .map(({ path }) => path)
    expect(followers.length).toBeGreaterThan(3)
    expect(followers.filter((path) => !path.startsWith('shared/ui/'))).toEqual([])
  })

  it.each([
    ['breakpoint', '@media (min-width: 1024px) { p { margin: 0 } }'],
    ['breakpoint', '@media (width >= 64rem) { p { margin: 0 } }'],
    ['breakpoint', '<p class="min-[1024px]:flex"></p>'],
    ['breakpoint', '<p class="max-[63.9rem]:hidden"></p>'],
    ['breakpoint', "const desktop = matchMedia('(min-width: 1024px)')"],
    ['raw colour', 'p { color: #9e2a22 }'],
    ['raw colour', '<p class="bg-[rgb(0_0_0)]"></p>'],
    ['raw colour', 'p { border: 1px solid red }'],
    ['raw colour', '<path fill="white" />'],
    ['font family', "p { font-family: 'Georgia' }"],
    ['font family', '<p class="font-[Georgia]"></p>'],
    ['font family', "pen.font = '560 20px Fraunces'"],
    ['font family', "const face = 'Nunito Sans'"],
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

  it('test_token_rule_accepts_the_named_breakpoints', () => {
    expect(
      tokenViolations('<p class="max-desktop:hidden desktop:flex wide:w-(--rail)"></p>')
    ).toEqual([])
    expect(tokenViolations('const query = matchMedia(`(min-width: ${from})`)')).toEqual([])
    expect(tokenViolations('@media (prefers-reduced-motion: reduce) { p { margin: 0 } }')).toEqual(
      []
    )
  })

  it('test_token_rule_accepts_the_file_of_a_font_which_is_not_its_name', () => {
    const preload =
      '<link rel="preload" as="font" href="/fonts/fraunces-latin-full-normal.woff2" />'

    expect(tokenViolations(preload)).toEqual([])
    expect(tokenViolations('/fonts/nunito-sans-latin-opsz-normal.woff2')).toEqual([])
  })

  it('test_features_never_import_other_features', () => {
    expect(crossFeatureImports(sources)).toEqual([])
    for (const text of [
      "import { x } from '../other/x'",
      "import '../other/x'",
      "export * from '../other/x'",
      "const x = () => import('../other/x')",
      "import {\n  x,\n} from /* why */ '../other/x'",
    ]) {
      expect(crossFeatureImports([feature(text)]), text).toEqual([
        'features/probe/probe.page.ts -> features/other/x',
      ])
    }
    expect(crossFeatureImports([feature("import './part'\nimport '../../core/x'")])).toEqual([])
  })

  it('test_no_page_keeps_something_of_its_own_under_a_key_of_an_invitation', () => {
    // The layout takes an invitation out of every address of a tree: a page that wrote
    // its choice under one of those keys would lose it, or have it read as a relative.
    const taken = (keys: string[]) =>
      keys.filter((key) => INVITATION_KEYS.some((invited) => key.endsWith(`: ${invited}`)))
    const keys = pageQueryKeys(sources)

    expect(keys.length).toBeGreaterThan(20)
    expect(keys).toContain('domain/thread/thread_address.ts: line')
    expect(taken(keys)).toEqual([])
    const probe = {
      path: 'domain/x/x_address.ts',
      text: 'interface XQuery {\n  you: string\n  at?: string\n}',
    }
    expect(taken(pageQueryKeys([probe]))).toEqual(['domain/x/x_address.ts: you'])
  })

  it('test_domain_is_pure', () => {
    expect(sources.filter(({ path }) => path.startsWith('domain/')).length).toBeGreaterThan(0)
    expect(impureDomainImports(sources)).toEqual([])
    expect(
      impureDomainImports([
        { path: 'domain/x.ts', text: "import '@angular/core'\nimport './y'\nimport '../core/z'" },
      ])
    ).toEqual(['domain/x.ts -> @angular/core', 'domain/x.ts -> core/z'])
  })

  it('test_the_year_of_a_person_comes_from_one_place', () => {
    expect(sources.length).toBeGreaterThan(50)
    expect(sources.flatMap((source) => yearViolations(source).map((v) => `${source.path}: ${v}`)))
      // Whoever is here dates the living: take the year from `domain/tree/person_year.ts`.
      .toEqual([])
  })

  it('test_the_year_of_an_event_is_read_in_one_place', { timeout: 120_000 }, () => {
    const found = [...lifeEventViolations(sources)]

    expect(found.length).toBeGreaterThan(50)
    // Whoever is here: `recordedYear` and `eventYear` give the year of an event.
    expect(found.filter(([, violations]) => violations.length > 0)).toEqual([])
  })

  it('test_the_core_reads_the_year_of_an_event_in_one_place_too', { timeout: 120_000 }, () => {
    // `genealogy` makes the years and `places` has none. Any other folder is judged.
    const found = [...lifeEventViolations(sharedDomainSources(), SHARED_ROOT)].filter(
      ([path]) => !/^domain\/(?:genealogy|places)\//.test(path)
    )

    expect(found.length).toBeGreaterThan(30)
    expect(found.filter(([, violations]) => violations.length > 0)).toEqual([])
  })

  it('test_the_place_of_an_event_comes_from_the_core', () => {
    const readers = sources.filter(({ text }) => readsPlaces(text) || readsCorrections(text))

    // Whoever is here skips the rule of the places out of their time, or what the owner
    // says of an event: ask `eventPlace`.
    expect(readers.map(({ path }) => path)).toEqual([])
  })

  it('test_a_place_is_printed_with_who_located_it', () => {
    const askers = [...sources, ...sharedDomainSources()].filter(
      ({ path, text }) => /\beventPlace\(/.test(text) && !path.startsWith('domain/genealogy/')
    )

    // For the country and the point. Whoever else is here prints a place without its mark:
    // ask `writtenPlace`, and say it with `writtenPlacePhrase`.
    expect(askers.map(({ path }) => path).sort()).toEqual([
      'domain/explorer/life_event_view.ts',
      'domain/explorer/written_place.ts',
      'domain/journey/birth_point.ts',
      'domain/origins/viewer_origins.ts',
    ])
  })

  it.each([
    ["import { estimatedYears as years } from '@monkiroots/shared'", 'estimatedYears'],
    ["export { bestKnownYear } from '@monkiroots/shared'", 'bestKnownYear'],
    [
      "import * as core from '@monkiroots/shared'\nconst y = core.estimatedYears(graph)",
      'estimatedYears',
    ],
    ["const { estimatedYear: y } = await import('@monkiroots/shared')", 'estimatedYear'],
    ["import('@monkiroots/shared').then((core) => core.bestKnownYear(p))", 'bestKnownYear'],
    ["const y = core['datedYear'](person)", 'datedYear'],
    ['const y = core.credibleYears(graph)[0].year', 'credibleYears'],
    ["const y = core.credibleEventYear(graph, 0, 'birth')", 'credibleEventYear'],
    ['const y = core.recordedCredibleYear(graph, 0)', 'recordedCredibleYear'],
    ["import { yearFromText } from '@monkiroots/shared'", 'yearFromText'],
    ['const y = person.birth?.year', 'year of a birth or a death'],
    ['const y = graph.persons[row].death!.year', 'year of a birth or a death'],
    ['const y = (birth ?? death)?.year', 'year of a birth or a death'],
    ["const y = birth['year']", 'year of a birth or a death'],
    ['const { year } = person.birth!', 'year of a birth or a death'],
    ['const f = ({ birth: { year: y } }) => y', 'year of a birth or a death'],
  ])('test_the_year_rule_catches: %s', (text, violation) => {
    expect(yearViolations({ path: 'domain/probe.ts', text })).toEqual([violation])
    expect(yearViolations({ path: 'domain/tree/person_year.ts', text })).toEqual([])
  })

  it('test_the_year_rule_accepts_the_one_place', () => {
    const text =
      'const y = tree.yearOf(person)?.year ?? recordedYear(person.birth) ?? life.from.year'

    expect(yearViolations({ path: 'domain/probe.ts', text })).toEqual([])
  })

  it('test_ui_kit_knows_nothing_of_the_app', () => {
    expect(appImportsOfTheKit(sources)).toEqual([])
    expect(
      appImportsOfTheKit([
        {
          path: 'shared/ui/x/x.ts',
          text: "import '@angular/core'\nimport '../y'\nimport '../../../core/z'",
        },
      ])
    ).toEqual(['shared/ui/x/x.ts -> core/z'])
  })
})
