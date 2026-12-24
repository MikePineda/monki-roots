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

const sourcesIn = (folder: string) =>
  readdirSync(folder)
    .filter((name) => name.endsWith('.ts') && !name.endsWith('.test.ts'))
    .map((name) => `${folder}/${name}`)
const sources = sourcesIn(import.meta.dirname)
const placeSources = sourcesIn(`${import.meta.dirname}/../places`)
const explorerSources = sourcesIn(`${import.meta.dirname}/../explorer`)

test('test_the_genealogy_domain_is_pure', () => {
  assert.ok(sources.length > 10)
  assertPure(sources)
})

test('test_the_places_domain_is_pure', () => {
  assert.ok(placeSources.length > 5)
  assertPure(placeSources)
})

test('test_the_explorer_domain_is_pure', () => {
  assert.ok(explorerSources.length > 15)
  assertPure(explorerSources)
})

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
