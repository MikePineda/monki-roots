import { test } from '@japa/runner'
import { rm } from 'node:fs/promises'
import app from '@adonisjs/core/services/app'
import db from '@adonisjs/lucid/services/db'
import type { PortraitIndex, TreeData } from '@monkiroots/shared'
import { smallTree } from '@monkiroots/shared/testing'
import { TreeFactory } from '#database/factories/tree_factory'
import Tree from '#models/tree'
import { sha256Of } from '#services/payload_compression'
import { PortraitLoader } from '#services/portrait_loader'
import { SnapshotRollback } from '#services/snapshot_rollback'
import { TreePolicyChanger } from '#services/tree_policy_changer'
import { PortraitFolder } from '#tests/support/portrait_folder'
import { rawGet, unlockCookieFor } from '#tests/support/raw_http'
import type { RawResponse } from '#tests/support/raw_http'
import { portraitPack } from '#tests/support/tar_archive'
import { TreeFiles } from '#tests/support/tree_files'
import { losslessWebp } from '#tests/support/webp_image'

const [YOUNG, OLD, OTHER] = [1, 2, 3].map((seed) => losslessWebp({ width: 10 * seed, seed }))
const FAMILY = smallTree({ young: { living: true, father: 'elder' }, plain: {} })
const NO_INDEX = 'noindex, nofollow'

const versionOf = (bytes: Buffer) => sha256Of(bytes).slice(0, 16)
const indexUrl = ({ slug }: Tree) => `/api/v1/trees/${slug}/portraits`
const imageUrl = (tree: Tree, personId: string) =>
  `${indexUrl(tree)}/${encodeURIComponent(personId)}`

/** What two answers must share to look alike. */
function comparable({ status, headers, body }: RawResponse) {
  const { date, 'x-request-id': id, ...others } = headers
  return { status, headers: others, body: body.toString() }
}

test.group('Tree portraits', (group) => {
  let files: TreeFiles
  let folder: PortraitFolder

  group.each.setup(async () => {
    files = await TreeFiles.create()
    folder = await PortraitFolder.create()
    return async () => {
      await files.remove()
      await folder.remove()
    }
  })

  async function treeOf(data: TreeData, state?: 'hidden' | 'full'): Promise<Tree> {
    const factory = state ? TreeFactory.apply(state) : TreeFactory
    const tree = await factory.merge({ rootPersonId: data.rootPersonId }).create()
    await files.import(tree, data)
    return tree
  }

  async function load(tree: Tree, images: Record<string, Buffer>) {
    const loader = await app.container.make(PortraitLoader)
    return loader.load(tree.slug, await files.write(portraitPack(images), '.tar'))
  }

  const get = (tree: Tree, url: string, headers: Record<string, string> = {}, method = 'GET') =>
    rawGet(url, { cookie: unlockCookieFor(tree), ...headers }, method)

  async function shown(tree: Tree): Promise<string[]> {
    const { status, body } = await get(tree, indexUrl(tree))
    if (status !== 200) throw new Error(`the index answered ${status}`)
    const { portraits } = JSON.parse(body.toString()) as PortraitIndex
    return portraits.map(({ personId }) => personId)
  }

  test('test_the_index_lists_only_people_who_may_be_shown', async ({ assert }) => {
    const tree = await treeOf(FAMILY)
    assert.deepEqual(await shown(tree), [])
    await load(tree, { young: YOUNG, elder: OLD })

    const { status, headers, body } = await get(tree, indexUrl(tree))

    assert.equal(status, 200)
    assert.deepEqual(JSON.parse(body.toString()), {
      portraits: [{ personId: 'elder', version: versionOf(OLD), width: 20, height: 1 }],
    })
    assert.match(headers['content-type']!, /^application\/json/)
    assert.equal(headers['cache-control'], 'private, no-cache')
    assert.equal(headers['vary'], 'Cookie')
    assert.equal(headers['x-robots-tag'], NO_INDEX)
    const again = await get(tree, indexUrl(tree), { 'if-none-match': headers.etag! })
    assert.equal(again.status, 304)
    assert.lengthOf(again.body, 0)
    assert.equal(again.headers.etag, headers.etag)
    assert.equal(again.headers['cache-control'], 'private, no-cache')

    await load(tree, { elder: OTHER })
    const renewed = await get(tree, indexUrl(tree), { 'if-none-match': headers.etag! })
    assert.equal(renewed.status, 200)
  })

  test('test_a_living_person_has_no_portrait_unless_the_policy_is_full ({$self})')
    .with(['name_only', 'hidden', 'full'] as const)
    .run(async ({ assert }, policy) => {
      const tree = await treeOf(FAMILY, policy === 'name_only' ? undefined : policy)
      await load(tree, { young: YOUNG, elder: OLD })

      const living = await get(tree, imageUrl(tree, 'young'))
      const dead = await get(tree, imageUrl(tree, 'elder'))

      assert.equal(living.status, policy === 'full' ? 200 : 404)
      assert.equal(dead.status, 200)
      assert.deepEqual(await shown(tree), policy === 'full' ? ['elder', 'young'] : ['elder'])
    })

  test('test_tightening_the_policy_hides_a_portrait_at_once', async ({ assert }) => {
    const tree = await treeOf(FAMILY, 'full')
    await load(tree, { young: YOUNG, elder: OLD })
    const versioned = `${imageUrl(tree, 'young')}?v=${versionOf(YOUNG)}`
    const before = await get(tree, versioned)
    assert.equal(before.status, 200)

    const changer = await app.container.make(TreePolicyChanger)
    await changer.change(tree.slug, { livingPolicy: 'name_only' })

    const after = await get(tree, versioned, { 'if-none-match': before.headers.etag! })
    assert.equal(after.status, 404)
    assert.deepEqual(await shown(tree), ['elder'])

    await changer.change(tree.slug, { livingPolicy: 'full' })
    assert.deepEqual(await shown(tree), ['elder', 'young'])
  })

  test('test_the_policy_of_the_tree_counts_even_before_a_new_snapshot', async ({ assert }) => {
    const tree = await treeOf(FAMILY, 'full')
    await load(tree, { young: YOUNG })
    assert.deepEqual(await shown(tree), ['young'])

    await tree.merge({ livingPolicy: 'hidden' }).save()

    assert.deepEqual(await shown(tree), [])
  })

  test('test_a_locked_tree_answers_404_for_the_index_and_for_an_image', async ({ assert }) => {
    const tree = await treeOf(FAMILY)
    await load(tree, { elder: OLD })
    const empty = await TreeFactory.create()
    const unknown = comparable(await rawGet('/api/v1/trees/nobody/portraits'))
    assert.equal(unknown.status, 404)
    assert.equal(unknown.headers['cache-control'], 'no-store')
    assert.equal(unknown.headers['x-robots-tag'], NO_INDEX)
    const { body } = await rawGet('/api/v1/trees/nobody')
    assert.equal(unknown.body, body.toString())

    for (const answer of [
      await rawGet(indexUrl(tree), { 'if-none-match': '*' }),
      await rawGet(imageUrl(tree, 'elder'), { 'if-none-match': '*' }),
      await rawGet(imageUrl(tree, 'stranger')),
      await rawGet('/api/v1/trees/nobody/portraits/elder'),
      await get(empty, indexUrl(empty)),
      await get(empty, imageUrl(empty, 'elder')),
    ]) {
      assert.deepEqual(comparable(answer), unknown)
    }
  })

  test('test_another_trees_cookie_opens_no_portrait', async ({ assert }) => {
    const mine = await treeOf(FAMILY)
    const other = await treeOf(FAMILY)
    await load(mine, { elder: OLD })
    await load(other, { elder: OTHER })

    const own = await get(mine, imageUrl(mine, 'elder'))
    assert.isTrue(own.body.equals(OLD))
    for (const url of [indexUrl(other), imageUrl(other, 'elder')]) {
      const { status } = await get(mine, url)
      assert.equal(status, 404)
    }
  })

  test('test_a_hidden_portrait_and_a_missing_one_answer_alike', async ({ assert }) => {
    const tree = await treeOf(FAMILY)
    await load(tree, { young: YOUNG, elder: OLD })

    for (const query of ['', `?v=${versionOf(YOUNG)}`]) {
      for (const method of ['GET', 'HEAD']) {
        const ask = async (personId: string) =>
          comparable(await get(tree, imageUrl(tree, personId) + query, {}, method))
        const hidden = await ask('young')
        assert.equal(hidden.status, 404)
        assert.deepEqual(await ask('plain'), hidden)
        assert.deepEqual(await ask('stranger'), hidden)
        assert.deepEqual(await ask('.malformed'), hidden)
      }
    }
  })

  test('test_an_image_is_served_as_webp_and_never_sniffed', async ({ assert }) => {
    const tree = await treeOf(FAMILY)
    await load(tree, { elder: OLD })

    const image = await get(tree, imageUrl(tree, 'elder'))
    const head = await get(tree, imageUrl(tree, 'elder'), {}, 'HEAD')

    assert.equal(image.status, 200)
    assert.isTrue(image.body.equals(OLD))
    assert.equal(head.status, 200)
    assert.lengthOf(head.body, 0)
    for (const { headers } of [image, head]) {
      assert.equal(headers['content-type'], 'image/webp')
      assert.equal(headers['content-length'], String(OLD.length))
      assert.equal(headers['x-content-type-options'], 'nosniff')
      assert.match(headers['content-security-policy'] as string, /default-src 'self'/)
      assert.equal(headers['referrer-policy'], 'no-referrer')
      assert.equal(headers['cross-origin-opener-policy'], 'same-origin')
      assert.equal(headers['cross-origin-resource-policy'], 'same-origin')
      assert.equal(headers['x-robots-tag'], NO_INDEX)
      assert.equal(headers['vary'], 'Cookie')
    }
  })

  test('test_an_image_is_immutable_only_with_its_version', async ({ assert }) => {
    const tree = await treeOf(FAMILY)
    await load(tree, { elder: OLD })
    const url = imageUrl(tree, 'elder')
    const current = `v=${versionOf(OLD)}`

    const versioned = await get(tree, `${url}?${current}`)
    assert.equal(versioned.headers['cache-control'], 'private, max-age=31536000, immutable')

    const others = ['', '?v=', '?v=0000000000000000', `?${current}&${current}`, `?x${current}`]
    for (const query of others) {
      const { status, headers, body } = await get(tree, url + query)
      assert.equal(status, 200)
      assert.isTrue(body.equals(OLD))
      assert.equal(headers['cache-control'], 'private, no-cache', query)
      const again = await get(tree, url + query, { 'if-none-match': headers.etag! })
      assert.equal(again.status, 304)
      assert.lengthOf(again.body, 0)
    }

    await load(tree, { elder: OTHER })
    const old = await get(tree, `${url}?${current}`, { 'if-none-match': versioned.headers.etag! })
    assert.equal(old.status, 200)
    assert.isTrue(old.body.equals(OTHER))
    assert.equal(old.headers['cache-control'], 'private, no-cache')
  })

  test('test_a_malformed_person_id_is_refused_before_any_lookup', async ({ assert }) => {
    const tree = await treeOf(FAMILY)
    await load(tree, { elder: OLD })
    const cookie = unlockCookieFor(tree)
    const { findBy } = Tree
    let lookups = 0
    Tree.findBy = () => {
      lookups++
      return Promise.resolve(null)
    }
    try {
      for (const id of ['..%2Felder', '%2Eelder', 'el%2Fder', 'el%5Cder', 'elder%00', '%20elder']) {
        const { status, body } = await rawGet(`${indexUrl(tree)}/${id}`, { cookie })
        assert.equal(status, 404, id)
        assert.equal(JSON.parse(body.toString()).code, 'E_TREE_NOT_FOUND')
      }
      const tooLong = await rawGet(`${indexUrl(tree)}/${'x'.repeat(96)}`, { cookie })
      assert.equal(tooLong.status, 404)
      assert.equal(lookups, 0)

      await rawGet(imageUrl(tree, 'elder'), { cookie })
      assert.equal(lookups, 1)
    } finally {
      Tree.findBy = findBy
    }
  })

  test('test_an_id_in_the_address_is_decoded_once: {$self}')
    .with(['a b', '100%', '%41', 'what?', '#7', 'ñandú 人', 'a+b&c=d;e', 'a%2Fb'])
    .run(async ({ assert }, id) => {
      const tree = await treeOf(smallTree({ [id]: {} }))
      await load(tree, { [id]: OLD })
      const [listed] = await shown(tree)
      assert.equal(listed, id)

      const image = await get(tree, `${imageUrl(tree, listed)}?v=${versionOf(OLD)}`)
      assert.equal(image.status, 200)
      assert.isTrue(image.body.equals(OLD))
      assert.match(image.headers['cache-control']!, /immutable/)

      const twice = encodeURIComponent(encodeURIComponent(id))
      const doubled = await get(tree, `${indexUrl(tree)}/${twice}`)
      assert.equal(doubled.status, 404)
    })

  test('test_an_id_that_does_not_decode_is_404_like_an_unknown_person: {$self}')
    .with(['%FF', '%', 'elder%2', '%ZZ', '%C0%80'])
    .run(async ({ assert }, id) => {
      const tree = await treeOf(FAMILY)
      await load(tree, { elder: OLD })

      const malformed = await get(tree, `${indexUrl(tree)}/${id}`)

      const unknown = await get(tree, imageUrl(tree, 'stranger'))
      assert.equal(malformed.status, 404)
      assert.isTrue(malformed.body.equals(unknown.body))
      for (const name of ['cache-control', 'x-robots-tag', 'content-security-policy']) {
        assert.equal(malformed.headers[name], unknown.headers[name])
      }
    })

  test('test_a_rollback_serves_only_the_portraits_of_its_own_people', async ({ assert }) => {
    const tree = await treeOf(smallTree({ root: { father: 'first' } }))
    await files.import(tree, smallTree({ root: { father: 'second' } }))
    await load(tree, { root: OTHER, second: OLD })
    assert.deepEqual(await shown(tree), ['root', 'second'])

    const rollback = await app.container.make(SnapshotRollback)
    await rollback.run(tree.slug)

    assert.deepEqual(await shown(tree), ['root'])
    const gone = await get(tree, imageUrl(tree, 'second'))
    assert.equal(gone.status, 404)

    // They belong to the tree, so they are back with the people of their import.
    await files.import(tree, smallTree({ root: { father: 'second' } }))
    assert.deepEqual(await shown(tree), ['root', 'second'])
  })

  test('test_a_rollback_to_a_stricter_snapshot_hides_the_living', async ({ assert }) => {
    const tree = await treeOf(FAMILY)
    const changer = await app.container.make(TreePolicyChanger)
    await changer.change(tree.slug, { livingPolicy: 'full' })
    await load(tree, { young: YOUNG, elder: OLD })
    assert.deepEqual(await shown(tree), ['elder', 'young'])

    const rollback = await app.container.make(SnapshotRollback)
    await rollback.run(tree.slug)

    assert.deepEqual(await shown(tree), ['elder'])
  })

  test('test_the_setting_shows_the_living_and_turning_it_off_hides_them_at_once', async ({
    assert,
  }) => {
    const tree = await treeOf(FAMILY)
    await load(tree, { young: YOUNG, elder: OLD })
    const versioned = `${imageUrl(tree, 'young')}?v=${versionOf(YOUNG)}`
    const changer = await app.container.make(TreePolicyChanger)
    assert.deepEqual(await shown(tree), ['elder'])
    const never = comparable(await get(tree, imageUrl(tree, 'stranger')))
    assert.deepEqual(comparable(await get(tree, versioned)), never)

    await changer.change(tree.slug, { livingPortraitsShown: true })

    const image = await get(tree, versioned)
    assert.equal(image.status, 200)
    assert.isTrue(image.body.equals(YOUNG))
    assert.equal(image.headers['cache-control'], 'private, max-age=31536000, immutable')
    const index = await get(tree, indexUrl(tree))
    assert.deepEqual(JSON.parse(index.body.toString()), {
      portraits: [
        { personId: 'elder', version: versionOf(OLD), width: 20, height: 1 },
        { personId: 'young', version: versionOf(YOUNG), width: 10, height: 1 },
      ],
    })

    await changer.change(tree.slug, { livingPortraitsShown: false })

    const revalidated = { 'if-none-match': image.headers.etag! }
    assert.deepEqual(comparable(await get(tree, versioned, revalidated)), never)
    const later = await get(tree, indexUrl(tree), { 'if-none-match': index.headers.etag! })
    assert.equal(later.status, 200)
    assert.deepEqual(await shown(tree), ['elder'])
  })

  test('test_a_setting_that_another_process_writes_counts_on_the_next_request', async ({
    assert,
  }) => {
    const tree = await treeOf(FAMILY)
    await load(tree, { young: YOUNG })
    // Past the models and the services of this process: only the file changes.
    const write = (value: number) =>
      db.rawQuery('update trees set living_portraits_shown = ? where id = ?', [value, tree.id])

    for (const [value, people, status] of [
      [1, ['young'], 200],
      [0, [], 404],
      [1, ['young'], 200],
    ] as const) {
      await write(value)
      assert.deepEqual(await shown(tree), people)
      const image = await get(tree, imageUrl(tree, 'young'))
      assert.equal(image.status, status)
    }
  })

  test('test_the_setting_shows_nobody_living_under_hidden', async ({ assert }) => {
    const tree = await treeOf(FAMILY, 'hidden')
    await tree.merge({ livingPortraitsShown: true }).save()
    await load(tree, { young: YOUNG, elder: OLD })

    assert.deepEqual(await shown(tree), ['elder'])
    const living = comparable(await get(tree, imageUrl(tree, 'young')))
    assert.equal(living.status, 404)
    assert.deepEqual(living, comparable(await get(tree, imageUrl(tree, 'stranger'))))
  })

  test('test_a_rollback_to_a_hidden_snapshot_hides_the_living_despite_the_setting', async ({
    assert,
  }) => {
    const tree = await treeOf(FAMILY, 'hidden')
    const changer = await app.container.make(TreePolicyChanger)
    await changer.change(tree.slug, { livingPolicy: 'name_only', livingPortraitsShown: true })
    await load(tree, { young: YOUNG, elder: OLD })
    assert.deepEqual(await shown(tree), ['elder', 'young'])

    const rollback = await app.container.make(SnapshotRollback)
    await rollback.run(tree.slug)

    assert.deepEqual(await shown(tree), ['elder'])
    const living = comparable(await get(tree, imageUrl(tree, 'young')))
    assert.deepEqual(living, comparable(await get(tree, imageUrl(tree, 'stranger'))))
  })

  test('test_with_the_setting_on_everything_else_still_answers_like_an_unknown_tree', async ({
    assert,
  }) => {
    const tree = await treeOf(FAMILY)
    await tree.merge({ livingPortraitsShown: true }).save()
    await load(tree, { young: YOUNG, elder: OLD })
    const unknown = comparable(await rawGet('/api/v1/trees/nobody/portraits'))
    assert.equal(unknown.status, 404)

    for (const answer of [
      await rawGet(indexUrl(tree)),
      await rawGet(imageUrl(tree, 'young')),
      await rawGet(`${imageUrl(tree, 'young')}?v=${versionOf(YOUNG)}`, { 'if-none-match': '*' }),
      await get(tree, imageUrl(tree, 'plain')),
      await get(tree, imageUrl(tree, 'stranger')),
      await get(tree, imageUrl(tree, '.malformed')),
    ]) {
      assert.deepEqual(comparable(answer), unknown)
    }
  })

  test('test_the_setting_changes_nothing_but_the_portraits', async ({ assert }) => {
    const tree = await treeOf(FAMILY)
    await load(tree, { young: YOUNG, elder: OLD })
    const changer = await app.container.make(TreePolicyChanger)
    const others = async () => [
      comparable(await get(tree, `/api/v1/trees/${tree.slug}`)),
      comparable(await get(tree, `/api/v1/trees/${tree.slug}/snapshot`)),
      comparable(
        await get(tree, `/api/v1/trees/${tree.slug}/snapshot`, { 'accept-encoding': 'br' })
      ),
      comparable(await rawGet(`/api/v1/trees/${tree.slug}`)),
    ]
    const before = await others()
    assert.deepEqual(
      before.map(({ status }) => status),
      [200, 200, 200, 200]
    )

    await changer.change(tree.slug, { livingPortraitsShown: true })

    assert.deepEqual(await shown(tree), ['elder', 'young'])
    assert.deepEqual(await others(), before)
  })

  test('test_a_portrait_whose_file_is_lost_is_404', async ({ assert }) => {
    const tree = await treeOf(FAMILY)
    await load(tree, { elder: OLD })
    await rm(folder.path, { recursive: true })

    const { status, body } = await get(tree, imageUrl(tree, 'elder'))

    assert.equal(status, 404)
    assert.equal(JSON.parse(body.toString()).code, 'E_TREE_NOT_FOUND')
  })
})
