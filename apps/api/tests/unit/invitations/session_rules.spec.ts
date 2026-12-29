import { test } from '@japa/runner'
import { readDeviceKey } from '#domain/device_key'
import { readInvitationSecret } from '#domain/invitation_secret'
import { LIST_PAGE_SIZE, readPage } from '#domain/list_page'
import { readRowId } from '#domain/row_id'
import { newSecret } from '#domain/oauth/secrets'
import { HOURLY_ALLOWANCES, SessionAllowance } from '#domain/session_allowance'
import { sessionKey } from '#domain/session_key'
import { keepsTheTree } from '#domain/tree_keeper'
import { cookieEntries, parseUnlockedTrees, unlockedEntry } from '#domain/unlocked_trees'
import { redactSecrets } from '#services/redact_secrets'
import {
  previousIsUnlocked,
  previousParseUnlockedTrees,
} from '#tests/support/previous_unlocked_trees'

const MINUTE = 60_000
const SID = 'AbCdEfGhIjKlMnOpQrStUv'

test.group('The session of an invitation', () => {
  const entry = { treeId: 1, generation: 'aa', issuedAt: 1000 }

  test('test_an_entry_remembers_the_invitation_and_the_id_of_its_session', ({ assert }) => {
    const fromLink = { ...entry, invitationId: 7, sid: SID }
    const withPassphrase = { ...entry, treeId: 2, sid: SID }

    const written = cookieEntries([entry, withPassphrase, fromLink])

    assert.deepEqual(written, [
      { treeId: 1, generation: 'aa', issuedAt: 1000 },
      { treeId: 2, generation: 'aa', issuedAt: 1000, sid: SID },
      { invitedTo: 1, invitationId: 7, generation: 'aa', issuedAt: 1000, sid: SID },
    ])
    assert.deepEqual(parseUnlockedTrees(written), [entry, withPassphrase, fromLink])
    assert.deepEqual(unlockedEntry([fromLink], { treeId: 1, generation: 'aa' }, 2000), fromLink)
    assert.isNull(unlockedEntry([fromLink], { treeId: 1, generation: 'bb' }, 2000))
    // Nothing else of what a cookie holds is carried along.
    assert.deepEqual(parseUnlockedTrees([{ ...entry, keeper: true, admin: 1 }]), [entry])
  })

  test('test_the_version_before_invitations_reads_a_session_from_a_link_as_locked', ({
    assert,
  }) => {
    // After a rollback that code reads these cookies, and it knows no invitation.
    const key = { treeId: 1, generation: 'aa' }
    const fromLink = cookieEntries([{ ...entry, invitationId: 7, sid: SID }])
    const withPassphrase = cookieEntries([{ ...entry, sid: SID }])

    assert.deepEqual(previousParseUnlockedTrees(fromLink), [])
    assert.isFalse(previousIsUnlocked(previousParseUnlockedTrees(fromLink), key, 2000))
    // Whoever typed the passphrase stays inside under either version.
    assert.isTrue(previousIsUnlocked(previousParseUnlockedTrees(withPassphrase), key, 2000))
    // The shape that it would take for the passphrase is written by nobody and read by nobody.
    const mistaken = [{ ...entry, invitationId: 7, sid: SID }]
    assert.isTrue(previousIsUnlocked(previousParseUnlockedTrees(mistaken), key, 2000))
    assert.deepEqual(parseUnlockedTrees(mistaken), [])
  })

  test('test_an_entry_of_a_link_names_its_tree_once_and_its_invitation: {$i}')
    .with([
      { invitedTo: 1, generation: 'aa', issuedAt: 1000 },
      { invitedTo: 1, treeId: 1, invitationId: 7, generation: 'aa', issuedAt: 1000 },
      { invitedTo: 1, treeId: 2, invitationId: 7, generation: 'aa', issuedAt: 1000 },
      { treeId: 1, invitationId: 7, generation: 'aa', issuedAt: 1000 },
      { treeId: 1, invitedTo: 1, generation: 'aa', issuedAt: 1000 },
      { invitationId: 7, generation: 'aa', issuedAt: 1000 },
      { invitedTo: '1', invitationId: 7, generation: 'aa', issuedAt: 1000 },
      { invitedTo: 1.5, invitationId: 7, generation: 'aa', issuedAt: 1000 },
      { invitedTo: 1, invitationId: 7, generation: '', issuedAt: 1000 },
      { invitedTo: 1, invitationId: 7, generation: 'aa', issuedAt: '1000' },
      { invitedTo: 1, invitationId: 7, generation: 'aa' },
    ])
    .run(({ assert }, written) => {
      assert.deepEqual(parseUnlockedTrees([written]), [])
    })

  test('test_an_invitation_that_cannot_be_read_is_never_taken_for_the_passphrase: {$i}')
    .with([null, 0, -1, 1.5, '7', Number.MAX_SAFE_INTEGER + 1, Number.NaN, {}, [7], true])
    .run(({ assert }, invitationId) => {
      assert.deepEqual(parseUnlockedTrees([{ ...entry, invitationId }]), [])
      const { treeId: invitedTo, ...rest } = entry
      assert.deepEqual(parseUnlockedTrees([{ ...rest, invitedTo, invitationId }]), [])
    })

  test('test_a_session_id_that_cannot_be_read_opens_nothing: {$i}')
    .with([null, 7, '', 'short', `${SID}x`, `${SID.slice(0, 21)}=`, [SID]])
    .run(({ assert }, sid) => {
      assert.deepEqual(parseUnlockedTrees([{ ...entry, sid }]), [])
    })

  test('test_whoever_came_in_with_the_passphrase_keeps_the_tree', ({ assert }) => {
    assert.isTrue(keepsTheTree({ invitationId: null }))
    assert.isFalse(keepsTheTree({ invitationId: 1 }))
    assert.isFalse(keepsTheTree({ invitationId: 987_654 }))
  })

  test('test_the_key_of_a_session_names_one_way_in_and_tells_nothing', ({ assert }) => {
    const key = sessionKey({ ...entry, invitationId: 7, sid: SID })

    assert.match(key, /^[0-9a-f]{64}$/)
    assert.equal(sessionKey({ sid: SID, invitationId: 7, ...entry }), key)
    const others = [
      { ...entry, invitationId: 7 },
      { ...entry, sid: SID },
      { ...entry, invitationId: 8, sid: SID },
      { ...entry, invitationId: 7, sid: `${SID.slice(0, 21)}w` },
      { ...entry, treeId: 2, invitationId: 7, sid: SID },
      { ...entry, generation: 'bb', invitationId: 7, sid: SID },
      { ...entry, issuedAt: 1001, invitationId: 7, sid: SID },
    ].map(sessionKey)
    assert.lengthOf(new Set([key, ...others]), others.length + 1)
    for (const told of ['aa', SID]) assert.notInclude(key, told)
  })
})

test.group('What a session may do in an hour', () => {
  test('test_each_allowance_is_counted_for_each_session_over_the_last_hour', ({ assert }) => {
    let now = 0
    const allowance = new SessionAllowance(() => now)
    assert.deepEqual(HOURLY_ALLOWANCES, { invitations: 20, visitor_changes: 30, feedback: 10 })

    for (let sent = 0; sent < 10; sent++) {
      assert.isNull(allowance.take('feedback', 'quimbo'))
      now += MINUTE
    }

    // The first one leaves the hour in 50 minutes.
    assert.equal(allowance.take('feedback', 'quimbo'), 50 * 60)
    assert.isNull(allowance.take('feedback', 'zelpha'))
    assert.isNull(allowance.take('invitations', 'quimbo'))
    now += 50 * MINUTE - 1
    assert.equal(allowance.take('feedback', 'quimbo'), 1)
    now += 1
    assert.isNull(allowance.take('feedback', 'quimbo'))
    // And the second one a minute later: a refusal took nothing.
    assert.equal(allowance.take('feedback', 'quimbo'), 60)
  })

  test('test_the_name_of_an_allowance_is_never_mixed_with_the_session', ({ assert }) => {
    const allowance = new SessionAllowance(() => 0)
    for (let sent = 0; sent < 10; sent++) allowance.take('feedback', 'quimbo')

    assert.isNotNull(allowance.take('feedback', 'quimbo'))
    assert.isNull(allowance.take('visitor_changes', 'quimbo'))
  })
})

test.group('What the routes of invitations read', () => {
  test('test_a_secret_is_the_prefix_and_32_random_bytes_and_nothing_else', ({ assert }) => {
    const secret = newSecret('invitation')

    assert.match(secret, /^mr_in_[A-Za-z0-9_-]{43}$/)
    assert.equal(readInvitationSecret(secret), secret)
    const mistaken = [
      ...[` ${secret}`, `${secret} `, `${secret}x`, secret.slice(0, -1), secret.slice(6)],
      ...[newSecret('access'), secret.replace('mr_in_', 'MR_IN_'), `${secret}\n`],
      ...['', null, undefined, 7, [secret], { secret }],
    ]
    for (const value of mistaken) assert.isNull(readInvitationSecret(value))
  })

  test('test_the_secret_of_a_link_is_masked_in_whatever_is_logged', ({ assert }) => {
    const secret = newSecret('invitation')

    const redacted = redactSecrets({
      url: `/t/glim/invitacion#${secret}`,
      err: new Error(`Unexpected token in {"secret":"${secret}"}`),
    }) as { url: string; err: Error }

    assert.equal(redacted.url, '/t/glim/invitacion#mr_in_[redacted]')
    assert.notInclude(redacted.err.message + redacted.err.stack, secret)
  })

  test('test_the_key_of_a_device_is_22_to_128_characters_of_base64url', ({ assert }) => {
    for (const key of ['a'.repeat(22), 'A-_9'.repeat(32), 'quimbo-device-key-0123456789']) {
      assert.equal(readDeviceKey(key), key)
    }
    const mistaken = [
      ...['a'.repeat(21), 'a'.repeat(129), `${'a'.repeat(22)} `, `${'a'.repeat(22)}=`],
      ...['', `${'a'.repeat(22)}\n`, 'quimbo device key 0123456789', null, undefined, 7],
      [['a'.repeat(22)]],
    ]
    for (const value of mistaken) assert.isNull(readDeviceKey(value))
  })

  test('test_a_page_and_the_number_of_a_row_are_read_from_an_address', ({ assert }) => {
    assert.equal(LIST_PAGE_SIZE, 50)
    assert.deepEqual(['1', '2', '999999'].map(readPage), [1, 2, 999_999])
    for (const value of [undefined, '', '0', '-1', '1.5', '1e3', ' 2', '1000000', ['2'], 2]) {
      assert.equal(readPage(value), 1)
    }
    assert.deepEqual(['1', '42', '999999999999999'].map(readRowId), [1, 42, 999_999_999_999_999])
    for (const value of ['', '0', '-1', '1.5', '1e3', ' 2', '1'.repeat(16), 'abc', 7, null]) {
      assert.isNull(readRowId(value))
    }
  })
})
