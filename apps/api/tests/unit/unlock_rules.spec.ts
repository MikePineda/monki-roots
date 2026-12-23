import { test } from '@japa/runner'
import { clientAddress } from '#domain/client_address'
import { isCrossSiteRequest } from '#domain/cross_site_request'
import { matchesEtag } from '#domain/etag_match'
import { policiesUpTo } from '#domain/living_policies'
import { normalizePassphrase, requireStrongPassphrase } from '#domain/passphrase'
import { isTreeSlug, requireLegendCutoffYear } from '#domain/tree_details'
import {
  isUnlocked,
  parseUnlockedTrees,
  UNLOCK_LIFETIME_MS,
  withUnlocked,
} from '#domain/unlocked_trees'

test.group('Client address', () => {
  const from = (header: string | undefined, trustedProxy?: 'cloudflare') =>
    clientAddress({ trustedProxy, cfConnectingIp: header, socketAddress: '10.0.0.7' })

  test('test_the_header_is_read_only_from_a_trusted_proxy', ({ assert }) => {
    assert.equal(from('192.0.2.1'), '10.0.0.7')
    assert.equal(from('192.0.2.1', 'cloudflare'), '192.0.2.1')
  })

  test('test_a_missing_or_malformed_header_falls_back_to_the_socket', ({ assert }) => {
    assert.equal(from(undefined, 'cloudflare'), '10.0.0.7')
    assert.equal(from('somebody', 'cloudflare'), '10.0.0.7')
  })

  test('test_an_ipv6_network_is_one_client', ({ assert }) => {
    const network = '2001:db8:0:1::/64'
    assert.equal(from('2001:db8:0:1::5', 'cloudflare'), network)
    assert.equal(from('2001:0DB8:0000:0001:a:b:c:d', 'cloudflare'), network)
    assert.notEqual(from('2001:db8:0:2::5', 'cloudflare'), network)
    assert.equal(from('::ffff:192.0.2.1', 'cloudflare'), '192.0.2.1')
    assert.equal(from('::1', 'cloudflare'), '0:0:0:0::/64')
  })
})

test.group('Cross-site requests', () => {
  const host = 'roots.example.com'

  test('test_only_the_own_site_may_ask', ({ assert }) => {
    const isCrossSite = (secFetchSite?: string, origin?: string) =>
      isCrossSiteRequest({ secFetchSite, origin, host })

    assert.isFalse(isCrossSite('same-origin', 'https://roots.example.com'))
    assert.isTrue(isCrossSite('cross-site'))
    assert.isTrue(isCrossSite('same-site'))
    assert.isFalse(isCrossSite(undefined, 'https://roots.example.com'))
    assert.isTrue(isCrossSite(undefined, 'https://example.org'))
    assert.isTrue(isCrossSite(undefined, 'null'))
    assert.isFalse(isCrossSite())
  })
})

test.group('Unlocked trees', () => {
  const entry = { treeId: 1, generation: 'aa', issuedAt: 1000 }

  test('test_only_the_same_tree_and_generation_is_unlocked', ({ assert }) => {
    assert.isTrue(isUnlocked([entry], { treeId: 1, generation: 'aa' }, 1000))
    assert.isFalse(isUnlocked([entry], { treeId: 1, generation: 'bb' }, 1000))
    assert.isFalse(isUnlocked([entry], { treeId: 2, generation: 'aa' }, 1000))
  })

  test('test_an_entry_expires_after_180_days', ({ assert }) => {
    const key = { treeId: 1, generation: 'aa' }

    assert.equal(UNLOCK_LIFETIME_MS, 180 * 24 * 3600 * 1000)
    assert.isTrue(isUnlocked([entry], key, 1000 + UNLOCK_LIFETIME_MS - 1))
    assert.isFalse(isUnlocked([entry], key, 1000 + UNLOCK_LIFETIME_MS))
  })

  test('test_unlocking_again_replaces_the_old_entry', ({ assert }) => {
    const next = { treeId: 1, generation: 'bb', issuedAt: 2000 }

    assert.deepEqual(withUnlocked([entry], next), [next])
  })

  test('test_an_unexpected_cookie_value_unlocks_nothing: {$i}')
    .with([null, 'text', 7, { treeId: 1 }, [null, 'x', { treeId: 1, passphraseVersion: 1 }]])
    .run(({ assert }, value) => assert.deepEqual(parseUnlockedTrees(value), []))
})

test.group('ETag', () => {
  test('test_if_none_match_uses_the_weak_comparison', ({ assert }) => {
    assert.isTrue(matchesEtag('"a", W/"b"', '"b"'))
    assert.isTrue(matchesEtag('*', '"b"'))
    assert.isFalse(matchesEtag('"a"', '"b"'))
    assert.isFalse(matchesEtag(undefined, '"b"'))
  })
})

test.group('What the owner types', () => {
  test('test_a_passphrase_needs_twelve_characters', ({ assert }) => {
    assert.throws(() => requireStrongPassphrase('eleven char'), /at least 12/)
    assert.throws(() => requireStrongPassphrase(`short${' '.repeat(20)}`), /at least 12/)
    assert.throws(() => requireStrongPassphrase('x'.repeat(257)), /at most 256/)
    assert.equal(requireStrongPassphrase('twelve chars'), 'twelve chars')
  })

  test('test_a_passphrase_is_the_same_on_every_keyboard', ({ assert }) => {
    assert.equal(normalizePassphrase('n\u0303'), '\u00F1')
  })

  test('test_a_slug_is_lowercase_letters_digits_and_hyphens', ({ assert }) => {
    assert.isTrue(isTreeSlug('glim-1'))
    for (const slug of ['ab', 'Glim', 'a b c', 'a/b/c', 'x'.repeat(41)]) {
      assert.isFalse(isTreeSlug(slug), slug)
    }
  })

  test('test_a_legend_cutoff_is_a_whole_year', ({ assert }) => {
    assert.equal(requireLegendCutoffYear(-50), -50)
    for (const year of [0, 1.5, Number.NaN]) assert.throws(() => requireLegendCutoffYear(year))
  })

  test('test_a_policy_allows_itself_and_the_stricter_ones', ({ assert }) => {
    assert.deepEqual(policiesUpTo('hidden'), ['hidden'])
    assert.deepEqual(policiesUpTo('name_only'), ['hidden', 'name_only'])
  })
})
