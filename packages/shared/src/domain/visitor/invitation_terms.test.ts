import assert from 'node:assert/strict'
import { test } from 'node:test'
import { INVITATION_TERMS } from './invitation_terms.ts'

test('test_a_link_lets_fifty_devices_in_and_expires_thirty_days_after_it_was_made', () => {
  assert.deepEqual(INVITATION_TERMS, { lifetimeMs: 30 * 24 * 60 * 60 * 1000, maxUses: 50 })
})
