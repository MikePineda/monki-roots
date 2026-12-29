import assert from 'node:assert/strict'
import { test } from 'node:test'
import { invitationState, keepsItsSessions, letsSomebodyIn } from './invitation_state.ts'

const NOW = Date.UTC(2026, 11, 29)
const open = { expiresAt: NOW + 1, usedCount: 2, maxUses: 3, withdrawnAt: null }

test('test_an_invitation_lets_somebody_in_until_it_expires_is_used_up_or_withdrawn', () => {
  assert.equal(invitationState(open, NOW), 'open')
  assert.equal(letsSomebodyIn(open, NOW), true)
})

test('test_an_invitation_expires_at_its_moment_and_not_after_it', () => {
  assert.equal(invitationState({ ...open, expiresAt: NOW }, NOW), 'expired')
  assert.equal(letsSomebodyIn({ ...open, expiresAt: NOW }, NOW), false)
})

test('test_an_invitation_with_no_uses_left_lets_nobody_in', () => {
  for (const usedCount of [3, 4]) {
    assert.equal(invitationState({ ...open, usedCount }, NOW), 'used_up')
    assert.equal(letsSomebodyIn({ ...open, usedCount }, NOW), false)
  }
})

test('test_a_withdrawn_invitation_lets_nobody_in_whatever_else_it_is', () => {
  for (const rest of [{}, { expiresAt: NOW - 1 }, { usedCount: 3 }]) {
    const withdrawn = { ...open, ...rest, withdrawnAt: NOW - 5 }
    assert.equal(invitationState(withdrawn, NOW), 'withdrawn')
    assert.equal(letsSomebodyIn(withdrawn, NOW), false)
  }
})

test('test_an_expired_invitation_is_called_expired_also_when_it_is_used_up', () => {
  assert.equal(invitationState({ ...open, expiresAt: NOW - 1, usedCount: 3 }, NOW), 'expired')
})

test('test_only_withdrawing_takes_away_the_access_of_who_came_in', () => {
  assert.equal(keepsItsSessions(open), true)
  const [expiredAndUsedUp, withdrawn] = [
    { ...open, expiresAt: 0, usedCount: 99 },
    { ...open, withdrawnAt: NOW },
  ]
  assert.equal(keepsItsSessions(expiredAndUsedUp), true)
  assert.equal(keepsItsSessions(withdrawn), false)
  assert.equal(keepsItsSessions({ withdrawnAt: 0 }), false)
})
