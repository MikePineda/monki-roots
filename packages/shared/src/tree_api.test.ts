import assert from 'node:assert/strict'
import { test } from 'node:test'
import { API_V1_PREFIX } from './index.ts'

test('test_tree_routes_live_under_a_version_prefix', () => {
  assert.equal(API_V1_PREFIX, '/api/v1')
})
