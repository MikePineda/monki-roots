import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'

const FORBIDDEN: [string, RegExp][] = [
  ['the JavaScript Date', /\bDate\b(?=[.(])|new Date/],
  ['a random source', /Math\.random/],
  ['a package or a Node module', /from '(?!\.\.?\/)/],
  ['a process or file global', /\b(?:process|Buffer|globalThis|window|document)\./],
  ['the synthetic tree', /from '.*testing/],
]

const domain = `${import.meta.dirname}/..`
/** Every folder there is, so a new one is judged from its first file. */
const folders = readdirSync(domain, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map(({ name }) => name)
const sourcesIn = (folder: string) =>
  readdirSync(`${domain}/${folder}`, { recursive: true, encoding: 'utf8' })
    .filter((name) => name.endsWith('.ts') && !name.endsWith('.test.ts'))
    .map((name) => `${domain}/${folder}/${name}`)

test('test_there_are_folders_to_judge', () => {
  assert.ok(folders.length >= 4)
})

for (const folder of folders) {
  test(`test_the_${folder}_domain_is_pure`, () => {
    const sources = sourcesIn(folder)
    assert.ok(sources.length > 5)
    assertPure(sources)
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

test('test_the_main_entry_point_does_not_export_the_synthetic_tree', () => {
  const index = readFileSync(`${import.meta.dirname}/../../index.ts`, 'utf8')
  assert.doesNotMatch(index, /testing/)
})
