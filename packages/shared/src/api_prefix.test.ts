import assert from 'node:assert/strict'
import { test } from 'node:test'
import { API_PREFIX } from './index.ts'

test('test_shared_package_exports_the_api_prefix', () => {
  assert.equal(API_PREFIX, '/api')
})

test('test_no_network_guard_is_loaded_before_shared_specs', async () => {
  const error = await fetch('https://example.com').then(
    () => null,
    (reason: unknown) => reason as Error
  )
  assert.equal((error?.cause as Error).message, 'no-network: blocked example.com')
})
