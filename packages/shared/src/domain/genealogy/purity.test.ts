import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'

/** `from`, `import 'x'`, `import('x')` and `require('x')`, of anything but a file beside it. */
const OUTSIDE_IMPORT = /(?:\b(?:from|import)\s*['"]|\b(?:import|require)\s*\(\s*['"`])(?!\.\.?\/)/

const FORBIDDEN: [string, RegExp][] = [
  ['the JavaScript Date', /\bDate\b(?=[.(])|new Date/],
  ['a random source', /Math\.random/],
  ['a package or a Node module', OUTSIDE_IMPORT],
  ['a process or file global', /\b(?:process|Buffer|globalThis|window|document)\./],
  ['the synthetic tree', /(?:from|import)\s*\(?\s*['"`].*testing/],
]

const domain = `${import.meta.dirname}/..`
/** Every file there is, also one that is in no folder, so a new one is judged from the start. */
const sources = readdirSync(domain, { recursive: true, encoding: 'utf8' }).filter(
  (path) => path.endsWith('.ts') && !path.endsWith('.test.ts')
)
const placeOf = (path: string) => (path.includes('/') ? path.split('/')[0]! : 'loose')

const places = [...new Set(sources.map(placeOf))]

test('test_there_are_folders_to_judge', () => {
  assert.ok(places.length >= 4)
})

for (const place of places) {
  test(`test_the_${place}_domain_is_pure`, () => {
    const paths = sources.filter((path) => placeOf(path) === place)
    if (place !== 'loose') assert.ok(paths.length > 5)
    assertPure(paths.map((path) => `${domain}/${path}`))
  })
}

function assertPure(paths: readonly string[]) {
  for (const name of paths) {
    const code = readFileSync(name, 'utf8')
    for (const [what, pattern] of FORBIDDEN) {
      assert.doesNotMatch(code, pattern, `${name} uses ${what}`)
    }
  }
}

test('test_an_import_is_seen_however_it_is_written', () => {
  const written = [
    "import { readFileSync } from 'node:fs'",
    'import { readFileSync } from "node:fs"',
    "import 'node:fs'",
    "export * from 'zod'",
    "await import('node:fs')",
    'await import( `node:fs` )',
    "await import(\n  'node:fs'\n)",
    "require('node:fs')",
  ]
  for (const code of written) assert.match(code, OUTSIDE_IMPORT, code)
  for (const code of ["import { a } from './a.ts'", "await import('../genealogy/a.ts')"]) {
    assert.doesNotMatch(code, OUTSIDE_IMPORT, code)
  }
})

test('test_the_main_entry_point_does_not_export_the_synthetic_tree', () => {
  const index = readFileSync(`${import.meta.dirname}/../../index.ts`, 'utf8')
  assert.doesNotMatch(index, /testing/)
})
