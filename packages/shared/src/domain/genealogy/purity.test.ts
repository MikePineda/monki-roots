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

const sources = readdirSync(import.meta.dirname).filter(
  (name) => name.endsWith('.ts') && !name.endsWith('.test.ts')
)

test('test_the_genealogy_domain_is_pure', () => {
  assert.ok(sources.length > 10)
  for (const name of sources) {
    const code = readFileSync(`${import.meta.dirname}/${name}`, 'utf8')
    for (const [what, pattern] of FORBIDDEN) {
      assert.doesNotMatch(code, pattern, `${name} uses ${what}`)
    }
  }
})

test('test_the_main_entry_point_does_not_export_the_synthetic_tree', () => {
  const index = readFileSync(`${import.meta.dirname}/../../index.ts`, 'utf8')
  assert.doesNotMatch(index, /testing/)
})
