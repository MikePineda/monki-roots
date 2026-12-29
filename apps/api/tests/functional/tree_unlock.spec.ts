import { test } from '@japa/runner'
import { randomBytes } from 'node:crypto'
import app from '@adonisjs/core/services/app'
import router from '@adonisjs/core/services/router'
import db from '@adonisjs/lucid/services/db'
import { syntheticTree } from '@monkiroots/shared/testing'
import { FACTORY_PASSPHRASE, TreeFactory } from '#database/factories/tree_factory'
import { UnlockLimiter } from '#domain/unlock_limiter'
import { withUnlocked } from '#domain/unlocked_trees'
import type { UnlockedTree } from '#domain/unlocked_trees'
import { Clock } from '#services/clock'
import { newPassphraseGeneration } from '#services/passphrase_generation'
import { PortraitLoader } from '#services/portrait_loader'
import { TreeRegistry } from '#services/tree_registry'
import { UNLOCK_COOKIE } from '#services/unlock_cookie'
import env from '#start/env'
import { unsetEnv } from '#tests/support/unset_env'
import { encryptUnlocked, rawGet, unlockCookieFor } from '#tests/support/raw_http'
import { portraitPack } from '#tests/support/tar_archive'
import { PortraitFolder } from '#tests/support/portrait_folder'
import { TreeFiles } from '#tests/support/tree_files'
import {
  callRoute,
  outcomeOf,
  rowsBehindTheRoutesOf,
  TREE_ROUTES,
  treeRouteCall,
} from '#tests/support/tree_routes'
import type { TreeRouteName } from '#tests/support/tree_routes'
import { inviteTo } from '#tests/support/invitations'
import { losslessWebp } from '#tests/support/webp_image'

const WRONG = 'not the passphrase'
/** Every route with a slug in its address, by name. */
const ISOLATED_ROUTES = Object.keys(TREE_ROUTES) as TreeRouteName[]
const NO_INDEX = 'noindex, nofollow'
const url = (slug: string, action = '') => `/api/v1/trees/${slug}${action && `/${action}`}`

async function snapshotStatus(slug: string, cookie: string): Promise<number> {
  const { status } = await rawGet(url(slug, 'snapshot'), { cookie })
  return status
}

test.group('Tree unlock', (group) => {
  const clock = { now: 0 }
  let files: TreeFiles
  let folder: PortraitFolder

  group.each.setup(async () => {
    clock.now = 0
    const limiter = new UnlockLimiter(() => clock.now)
    app.container.swap(UnlockLimiter, () => limiter)
    files = await TreeFiles.create()
    folder = await PortraitFolder.create()
    return async () => {
      app.container.restore(UnlockLimiter)
      await files.remove()
      await folder.remove()
    }
  })

  test('test_a_locked_tree_tells_only_its_name', async ({ client }) => {
    const tree = await TreeFactory.create()
    await files.import(tree, syntheticTree())

    const response = await client.get(url(tree.slug))

    response.assertStatus(200)
    response.assertBody({
      slug: tree.slug,
      name: tree.name,
      unlocked: false,
      snapshotVersion: null,
      legendCutoffYear: null,
    })
    response.assertHeader('cache-control', 'no-store')
    response.assertHeader('x-robots-tag', NO_INDEX)
  })

  test('test_an_unknown_tree_is_404')
    .with(['nobody', 'NOT-A-SLUG', 'x'])
    .run(async ({ client }, slug) => {
      const response = await client.get(url(slug))

      response.assertStatus(404)
      response.assertBodyContains({ code: 'E_TREE_NOT_FOUND' })
      response.assertHeader('x-robots-tag', NO_INDEX)
    })

  test('test_the_right_passphrase_unlocks_the_tree', async ({ client, assert }) => {
    const tree = await TreeFactory.create()
    await files.import(tree, syntheticTree())

    const response = await client
      .post(url(tree.slug, 'unlock'))
      .json({ passphrase: FACTORY_PASSPHRASE })

    response.assertStatus(200)
    response.assertBody({
      slug: tree.slug,
      name: tree.name,
      unlocked: true,
      snapshotVersion: 1,
      legendCutoffYear: 1500,
      // Whoever has the passphrase keeps the tree.
      keeper: true,
    })
    const [cookie] = response.header('set-cookie') as unknown as string[]
    for (const attribute of [/; HttpOnly/i, /; SameSite=Lax/i, /; Path=\/api(;|$)/i]) {
      assert.match(cookie, attribute)
    }
    assert.include(cookie, `Max-Age=${180 * 24 * 3600}`)
    assert.notInclude(decodeURIComponent(cookie), 'treeId')
    const snapshot = await rawGet(url(tree.slug, 'snapshot'), { cookie: cookie.split(';')[0] })
    assert.equal(snapshot.status, 200)
  })

  test('test_a_wrong_passphrase_is_401_and_sets_no_cookie', async ({ client, assert }) => {
    const tree = await TreeFactory.create()

    const response = await client.post(url(tree.slug, 'unlock')).json({ passphrase: WRONG })

    response.assertStatus(401)
    response.assertBodyContains({ code: 'E_INVALID_PASSPHRASE' })
    assert.isUndefined(response.header('set-cookie'))
  })

  test('test_a_body_without_a_passphrase_is_refused_and_not_counted', async ({ client }) => {
    const tree = await TreeFactory.create()
    for (const body of [{}, { passphrase: 7 }, { passphrase: '' }, {}, {}, {}]) {
      const response = await client.post(url(tree.slug, 'unlock')).json(body)
      response.assertStatus(422)
      response.assertBodyContains({ code: 'E_VALIDATION_ERROR' })
    }
  })

  test('test_malformed_json_is_never_quoted_back', async ({ client, assert }) => {
    const tree = await TreeFactory.create()

    const response = await client
      .post(url(tree.slug, 'unlock'))
      .header('content-type', 'application/json')
      .setup((request) => {
        request.request.send(`{"passphrase":"${FACTORY_PASSPHRASE}`)
      })

    response.assertStatus(400)
    response.assertBodyContains({ code: 'E_INVALID_JSON' })
    assert.notInclude(response.text(), 'quimbo')
  })

  test('test_the_sixth_wrong_passphrase_in_a_minute_is_429_with_retry_after', async ({
    client,
  }) => {
    const tree = await TreeFactory.create()
    for (let attempt = 0; attempt < 5; attempt++) {
      const response = await client.post(url(tree.slug, 'unlock')).json({ passphrase: WRONG })
      response.assertStatus(401)
    }
    clock.now += 20_000

    const sixth = await client.post(url(tree.slug, 'unlock')).json({ passphrase: WRONG })

    sixth.assertStatus(429)
    sixth.assertBodyContains({ code: 'E_TOO_MANY_REQUESTS' })
    sixth.assertHeader('retry-after', '40')
  })

  test('test_a_limited_client_is_refused_even_with_the_right_passphrase', async ({ client }) => {
    const tree = await TreeFactory.create()
    const unlock = (passphrase: string) =>
      client.post(url(tree.slug, 'unlock')).json({ passphrase })
    for (let attempt = 0; attempt < 5; attempt++) await unlock(WRONG)

    const limited = await unlock(FACTORY_PASSPHRASE)
    limited.assertStatus(429)

    clock.now += 60_000
    const later = await unlock(FACTORY_PASSPHRASE)
    later.assertStatus(200)
  })

  test('test_a_burst_of_wrong_passphrases_cannot_outrun_the_limit', async ({ client, assert }) => {
    const tree = await TreeFactory.create()

    const responses = await Promise.all(
      Array.from({ length: 12 }, () =>
        client.post(url(tree.slug, 'unlock')).json({ passphrase: WRONG })
      )
    )

    assert.lengthOf(
      responses.filter((response) => response.status() === 401),
      5
    )
  })

  test('test_right_passphrases_are_never_limited', async ({ client }) => {
    const tree = await TreeFactory.create()
    for (let attempt = 0; attempt < 8; attempt++) {
      const response = await client
        .post(url(tree.slug, 'unlock'))
        .json({ passphrase: FACTORY_PASSPHRASE })
      response.assertStatus(200)
    }
  })

  test('test_an_unknown_tree_counts_like_a_wrong_passphrase', async ({ client }) => {
    for (let attempt = 0; attempt < 5; attempt++) {
      const response = await client.post(url('nobody', 'unlock')).json({ passphrase: WRONG })
      response.assertStatus(404)
    }

    const sixth = await client.post(url('nobody', 'unlock')).json({ passphrase: WRONG })

    sixth.assertStatus(429)
  })

  test('test_client_ip_comes_from_cloudflare_only_when_trusted', async ({
    client,
    assert,
    cleanup,
  }) => {
    cleanup(() => unsetEnv('TRUSTED_PROXY'))
    const statusesFrom = async (slug: string) => {
      const statuses: number[] = []
      for (let host = 1; host <= 6; host++) {
        const response = await client
          .post(url(slug, 'unlock'))
          .header('cf-connecting-ip', `192.0.2.${host}`)
          .header('x-forwarded-for', `198.51.100.${host}`)
          .json({ passphrase: WRONG })
        statuses.push(response.status())
      }
      return statuses
    }
    const tree = await TreeFactory.create()

    unsetEnv('TRUSTED_PROXY')
    assert.deepEqual(await statusesFrom(tree.slug), [401, 401, 401, 401, 401, 429])
    env.set('TRUSTED_PROXY', 'cloudflare')
    assert.deepEqual(await statusesFrom(tree.slug), [401, 401, 401, 401, 401, 401])
  })

  test('test_cross_site_unlock_is_rejected', async ({ client, assert }) => {
    const tree = await TreeFactory.create()
    const headers: [string, string][] = [
      ['sec-fetch-site', 'cross-site'],
      ['origin', 'https://example.org'],
    ]
    for (const action of ['unlock', 'lock']) {
      for (const [name, value] of headers) {
        const response = await client
          .post(url(tree.slug, action))
          .header(name, value)
          .json({ passphrase: FACTORY_PASSPHRASE })

        response.assertStatus(403)
        response.assertBodyContains({ code: 'E_CROSS_SITE_REQUEST' })
        assert.isUndefined(response.header('set-cookie'))
      }
    }
  })

  test('test_the_own_site_may_unlock', async ({ client }) => {
    const tree = await TreeFactory.create()

    const response = await client
      .post(url(tree.slug, 'unlock'))
      .header('origin', `http://${env.get('HOST')}:${env.get('PORT')}`)
      .json({ passphrase: FACTORY_PASSPHRASE })

    response.assertStatus(200)
  })

  test('test_{$self}_needs_a_json_body')
    .with(['unlock', 'lock'])
    .run(async ({ client }, action) => {
      const tree = await TreeFactory.create()

      const response = await client
        .post(url(tree.slug, action))
        .form({ passphrase: FACTORY_PASSPHRASE })

      response.assertStatus(415)
      response.assertBodyContains({ code: 'E_UNSUPPORTED_MEDIA_TYPE' })
    })

  test('test_unlocking_one_tree_never_opens_another ({$self})')
    .with([...ISOLATED_ROUTES])
    .run(async ({ client, assert }, route) => {
      const [mine, other] = await TreeFactory.createMany(2)
      await files.import(mine, syntheticTree())
      await files.import(other, syntheticTree({ seed: 2 }))
      const cookie = unlockCookieFor(mine)

      if (route === 'show') {
        const { body } = await rawGet(url(other.slug), { cookie })
        const summary = JSON.parse(body.toString())
        assert.isFalse(summary.unlocked)
        assert.isNull(summary.snapshotVersion)
      } else if (route === 'snapshot') {
        assert.equal(await snapshotStatus(mine.slug, cookie), 200)
        assert.equal(await snapshotStatus(other.slug, cookie), 404)
      } else if (route === 'portraits.index' || route === 'portraits.show') {
        const loader = await app.container.make(PortraitLoader)
        const pack = await files.write(portraitPack({ S000100: losslessWebp() }), '.tar')
        for (const { slug } of [mine, other]) await loader.load(slug, pack)
        const path = route === 'portraits.index' ? 'portraits' : 'portraits/S000100'
        const ofMine = await rawGet(url(mine.slug, path), { cookie })
        const ofOther = await rawGet(url(other.slug, path), { cookie })
        assert.equal(ofMine.status, 200)
        assert.equal(ofOther.status, 404)
      } else if (route === 'unlock') {
        const response = await client
          .post(url(other.slug, 'unlock'))
          .header('cookie', cookie)
          .json({ passphrase: WRONG })
        response.assertStatus(401)
        assert.isUndefined(response.header('set-cookie'))
      } else if (route === 'invitations.redeem') {
        // A link of mine opens nothing at the address of the other.
        const { secret } = await inviteTo(mine)
        const response = await client
          .post(url(other.slug, 'invitations/redeem'))
          .header('cookie', cookie)
          .json({ secret })
        response.assertStatus(404)
        assert.isUndefined(response.header('set-cookie'))
        assert.equal(await snapshotStatus(other.slug, cookie), 404)
      } else if (route !== 'lock') {
        // The same call with a row of each tree behind it: mine answers, the other is no tree.
        const ofMine = await callRoute(
          client,
          treeRouteCall(route, mine.slug, await rowsBehindTheRoutesOf(mine)),
          cookie
        )
        const ofOther = await callRoute(
          client,
          treeRouteCall(route, other.slug, await rowsBehindTheRoutesOf(other)),
          cookie
        )
        assert.match(outcomeOf(ofMine), /^20[014]$/)
        assert.equal(outcomeOf(ofOther), '404 E_TREE_NOT_FOUND')
      } else {
        // Locking the other tree must not unlock it, nor lock mine.
        const response = await client
          .post(url(other.slug, 'lock'))
          .header('cookie', cookie)
          .json({})
        response.assertStatus(204)
        const [after] = (response.header('set-cookie') as unknown as string[])[0].split(';')
        assert.equal(await snapshotStatus(mine.slug, after), 200)
        assert.equal(await snapshotStatus(other.slug, after), 404)
      }
    })

  test('test_every_route_of_a_tree_is_checked_for_isolation', ({ assert }) => {
    const routes = Object.values(router.toJSON())
      .flat()
      .filter(({ pattern }) => pattern.includes(':slug'))

    // A new route goes into the list above, together with its case in the test.
    assert.sameMembers(
      routes.map(({ name }) => name),
      ISOLATED_ROUTES.map((name) => `trees.${name}`)
    )
  })

  test('test_several_trees_are_unlocked_at_once_and_locked_one_by_one', async ({
    client,
    assert,
  }) => {
    const [first, second] = await TreeFactory.createMany(2)
    const isUnlocked = async (slug: string, cookie: string) => {
      const { body } = await rawGet(url(slug), { cookie })
      return JSON.parse(body.toString()).unlocked
    }
    const cookieOf = (response: { header(name: string): unknown }) =>
      (response.header('set-cookie') as string[])[0].split(';')[0]

    const both = cookieOf(
      await client
        .post(url(second.slug, 'unlock'))
        .header('cookie', unlockCookieFor(first))
        .json({ passphrase: FACTORY_PASSPHRASE })
    )
    assert.isTrue(await isUnlocked(first.slug, both))
    assert.isTrue(await isUnlocked(second.slug, both))

    const one = await client.post(url(first.slug, 'lock')).header('cookie', both).json({})
    one.assertStatus(204)
    assert.isFalse(await isUnlocked(first.slug, cookieOf(one)))
    assert.isTrue(await isUnlocked(second.slug, cookieOf(one)))

    const none = await client
      .post(url(second.slug, 'lock'))
      .header('cookie', cookieOf(one))
      .json({})
    assert.equal(cookieOf(none), `${UNLOCK_COOKIE}=`)
  })

  test('test_locking_empties_the_cache_of_the_browser_and_nothing_else', async ({
    client,
    assert,
  }) => {
    const tree = await TreeFactory.create()

    // The same for a tree that does not exist, or it would tell them apart.
    for (const slug of [tree.slug, 'nobody']) {
      const response = await client.post(url(slug, 'lock')).json({})
      response.assertStatus(204)
      // `"storage"` and `"*"` would take the installed app and every other tree away.
      response.assertHeader('clear-site-data', '"cache"')
    }
    const refused = await client
      .post(url(tree.slug, 'lock'))
      .header('sec-fetch-site', 'cross-site')
      .json({})
    refused.assertStatus(403)
    assert.isUndefined(refused.header('clear-site-data'))
  })

  test('test_changing_the_passphrase_locks_every_device', async ({ client, assert }) => {
    const tree = await TreeFactory.create()
    await files.import(tree, syntheticTree())
    const cookie = unlockCookieFor(tree)
    assert.equal(await snapshotStatus(tree.slug, cookie), 200)

    const registry = await app.container.make(TreeRegistry)
    await registry.changePassphrase(tree.slug, 'brisella hums at noon')

    assert.equal(await snapshotStatus(tree.slug, cookie), 404)
    const old = await client.post(url(tree.slug, 'unlock')).json({ passphrase: FACTORY_PASSPHRASE })
    old.assertStatus(401)
    const changed = await client
      .post(url(tree.slug, 'unlock'))
      .json({ passphrase: 'brisella hums at noon' })
    changed.assertStatus(200)
  })

  test('test_a_restored_backup_does_not_revive_a_revoked_cookie', async ({ assert }) => {
    const tree = await TreeFactory.create()
    await files.import(tree, syntheticTree())
    const registry = await app.container.make(TreeRegistry)
    const backup = await db.from('trees').where('id', tree.id).first()
    const revoked = unlockCookieFor(await registry.changePassphrase(tree.slug, 'second fizzy tea'))
    await registry.changePassphrase(tree.slug, 'third fizzy tea')

    await db.from('trees').where('id', tree.id).update(backup)
    assert.equal(await snapshotStatus(tree.slug, revoked), 404)
    // The version counts up to the revoked one again; its generation never returns.
    const again = await registry.changePassphrase(tree.slug, 'fourth fizzy tea')
    assert.equal(again.passphraseVersion, 2)
    assert.equal(await snapshotStatus(tree.slug, revoked), 404)
    assert.equal(await snapshotStatus(tree.slug, unlockCookieFor(again)), 200)
  })

  test('test_an_unlock_older_than_180_days_is_ignored', async ({ client, assert, cleanup }) => {
    const tree = await TreeFactory.create()
    await files.import(tree, syntheticTree())
    const response = await client
      .post(url(tree.slug, 'unlock'))
      .json({ passphrase: FACTORY_PASSPHRASE })
    const [cookie] = (response.header('set-cookie') as unknown as string[])[0].split(';')
    const inDays = (days: number) => {
      const now = new Date(Date.now() + days * 24 * 3600 * 1000)
      app.container.swap(Clock, () => ({ now: () => now }))
    }
    cleanup(() => app.container.restore(Clock))

    inDays(179)
    assert.equal(await snapshotStatus(tree.slug, cookie), 200)
    inDays(181)
    assert.equal(await snapshotStatus(tree.slug, cookie), 404)
  })

  test('test_a_cookie_with_every_tree_it_may_hold_fits_in_a_browser', ({ assert }) => {
    let entries: UnlockedTree[] = []
    for (let treeId = 1000; treeId < 1100; treeId++) {
      const issuedAt = Date.now()
      // As long as an entry gets: from a link, with the id of its session.
      const from = { invitationId: 987_654_321, sid: randomBytes(16).toString('base64url') }
      const entry = { treeId, generation: newPassphraseGeneration(), issuedAt, ...from }
      entries = withUnlocked(entries, entry)
    }

    // Browsers drop a cookie of more than 4096 bytes, name and attributes included.
    assert.isBelow(encodeURIComponent(encryptUnlocked(entries)).length, 3800)
  })

  test('test_a_tampered_cookie_is_ignored', async ({ client, assert }) => {
    const tree = await TreeFactory.create()
    await files.import(tree, syntheticTree())
    const good = unlockCookieFor(tree)
    const at = Math.floor(good.length / 2)
    const flipped = `${good.slice(0, at)}${good[at] === 'A' ? 'B' : 'A'}${good.slice(at + 1)}`
    const plain = Buffer.from(
      JSON.stringify({
        message: [{ treeId: tree.id, generation: tree.passphraseGeneration, issuedAt: Date.now() }],
      })
    ).toString('base64url')

    for (const cookie of [
      flipped,
      good.slice(0, -5),
      `${UNLOCK_COOKIE}=`,
      `${UNLOCK_COOKIE}=e:garbage`,
      `${UNLOCK_COOKIE}=e%3A${plain}`,
      `${UNLOCK_COOKIE}=s:${plain}`,
      `${UNLOCK_COOKIE}=%E0%A4%A`,
      // The value of another encrypted cookie does not fit this name.
      good.replace(UNLOCK_COOKIE, 'another'),
    ]) {
      const summary = await rawGet(url(tree.slug), { cookie })
      assert.equal(summary.status, 200, cookie)
      assert.isFalse(JSON.parse(summary.body.toString()).unlocked, cookie)
      assert.equal(await snapshotStatus(tree.slug, cookie), 404)
    }
    const unlock = await client
      .post(url(tree.slug, 'unlock'))
      .header('cookie', flipped)
      .json({ passphrase: FACTORY_PASSPHRASE })
    unlock.assertStatus(200)
  })
})
