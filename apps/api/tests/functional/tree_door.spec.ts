import { test } from '@japa/runner'
import type { ApiClient } from '@japa/api-client'
import app from '@adonisjs/core/services/app'
import router from '@adonisjs/core/services/router'
import db from '@adonisjs/lucid/services/db'
import { syntheticTree } from '@monkiroots/shared/testing'
import { TreeFactory } from '#database/factories/tree_factory'
import { FACTORY_DEVICE_KEY } from '#database/factories/tree_invitation_factory'
import { keepsTheTree } from '#domain/tree_keeper'
import type Tree from '#models/tree'
import { InvitationRegistry } from '#services/invitation_registry'
import { PortraitLoader } from '#services/portrait_loader'
import { inviteTo, linkCookieFor, passphraseCookieFor } from '#tests/support/invitations'
import { PortraitFolder } from '#tests/support/portrait_folder'
import { unlockCookieFor } from '#tests/support/raw_http'
import { portraitPack } from '#tests/support/tar_archive'
import { TreeFiles } from '#tests/support/tree_files'
import {
  callRoute,
  outcomeOf,
  routesFor,
  rowsBehindTheRoutesOf,
  TREE_ROUTES,
  treeRouteCall,
} from '#tests/support/tree_routes'
import type { RouteRows, TreeRouteName } from '#tests/support/tree_routes'
import { losslessWebp } from '#tests/support/webp_image'

/** Every route of a tree that is not a GET: each is behind the same-site check. */
const WRITE_ROUTES = (Object.keys(TREE_ROUTES) as TreeRouteName[]).filter(
  (name) => treeRouteCall(name, 'glim', { invitation: 1, visitor: 1, feedback: 1 }).method !== 'GET'
)

const LOCKED = '404 E_TREE_NOT_FOUND'
const NOT_THE_KEEPER = '403 E_KEEPER_ONLY'
const WORKS: Record<TreeRouteName, string | null> = {
  ...{ 'show': null, 'unlock': null, 'lock': null, 'invitations.redeem': null },
  ...{ 'snapshot': '200', 'portraits.index': '200', 'portraits.show': '200' },
  ...{ 'invitations.index': '200', 'invitations.store': '201', 'invitations.destroy': '204' },
  ...{ 'visitor.show': '200', 'visitor.update': '200', 'feedback.store': '201' },
  ...{ 'visitors.index': '200', 'visitors.destroy': '204' },
  ...{ 'feedback.index': '200', 'feedback.update': '200', 'feedback.destroy': '204' },
}

test.group('The door of a tree', (group) => {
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

  /** A tree with a portrait and a row behind every address that names one. */
  async function treeWithRows(): Promise<{ tree: Tree; rows: () => Promise<RouteRows> }> {
    const tree = await TreeFactory.create()
    await files.import(tree, syntheticTree())
    const loader = await app.container.make(PortraitLoader)
    await loader.load(
      tree.slug,
      await files.write(portraitPack({ S000100: losslessWebp() }), '.tar')
    )
    // New ones for each round: a call that works erases or withdraws its own.
    const rows = () => rowsBehindTheRoutesOf(tree)
    return { tree, rows }
  }

  async function outcomes(
    client: ApiClient,
    names: TreeRouteName[],
    tree: Tree,
    rows: RouteRows,
    cookie: string
  ) {
    const answers: Partial<Record<TreeRouteName, string>> = {}
    for (const name of names) {
      const response = await callRoute(client, treeRouteCall(name, tree.slug, rows), cookie)
      answers[name] = outcomeOf(response)
    }
    return answers
  }

  const expected = (names: TreeRouteName[], answer: (name: TreeRouteName) => string | null) =>
    Object.fromEntries(names.map((name) => [name, answer(name)]))

  test('test_every_route_of_a_tree_says_who_it_answers', ({ assert }) => {
    const routes = Object.values(router.toJSON())
      .flat()
      .filter(({ pattern }) => pattern.includes(':slug'))

    // A new route goes into `TREE_ROUTES`, and the tests below walk it.
    assert.sameMembers(
      routes.map(({ name }) => name),
      Object.keys(TREE_ROUTES).map((name) => `trees.${name}`)
    )
    for (const route of routes) {
      const name = String(route.name).replace('trees.', '') as TreeRouteName
      const call = treeRouteCall(name, 'glim', { invitation: 1, visitor: 1, feedback: 1 })
      assert.include(route.methods, call.method, name)
    }
  })

  test('test_every_route_of_a_tree_answers_locked_to_the_session_of_a_withdrawn_link', async ({
    client,
    assert,
  }) => {
    const { tree, rows } = await treeWithRows()
    const { invitation } = await inviteTo(tree)
    const cookie = linkCookieFor(tree, invitation.id)
    const [unlocked, keeper] = [routesFor('unlocked'), routesFor('keeper')]

    // First with the link in force, or a route that is always 404 would prove nothing.
    assert.deepEqual(
      await outcomes(client, unlocked, tree, await rows(), cookie),
      expected(unlocked, (name) => WORKS[name])
    )
    assert.deepEqual(
      await outcomes(client, keeper, tree, await rows(), unlockCookieFor(tree)),
      expected(keeper, (name) => WORKS[name])
    )
    const registry = await app.container.make(InvitationRegistry)
    await registry.withdraw(tree, invitation.id)

    const all = [...unlocked, ...keeper]
    assert.deepEqual(
      await outcomes(client, all, tree, await rows(), cookie),
      expected(all, () => LOCKED)
    )
    const summary = await client.get(`/api/v1/trees/${tree.slug}`).header('cookie', cookie)
    summary.assertBody({
      slug: tree.slug,
      name: tree.name,
      unlocked: false,
      snapshotVersion: null,
      legendCutoffYear: null,
    })
  })

  test('test_every_route_of_a_tree_answers_locked_to_{$self}')
    .with(['no cookie', 'the cookie of another tree', 'a link of another tree'] as const)
    .run(async ({ client, assert }, who) => {
      const { tree, rows } = await treeWithRows()
      const other = await TreeFactory.create()
      const elsewhere = await inviteTo(other)
      const cookie = {
        'no cookie': '',
        'the cookie of another tree': unlockCookieFor(other),
        'a link of another tree': linkCookieFor(tree, elsewhere.invitation.id),
      }[who]
      const all = [...routesFor('unlocked'), ...routesFor('keeper')]

      assert.deepEqual(
        await outcomes(client, all, tree, await rows(), cookie),
        expected(all, () => LOCKED)
      )
    })

  test('test_no_other_site_can_call_a_route_of_a_tree_that_changes_something: {$self}')
    .with(WRITE_ROUTES)
    .run(async ({ client, assert }, name) => {
      const { tree, rows } = await treeWithRows()
      const call = treeRouteCall(name, tree.slug, await rows())
      const tables = ['tree_invitations', 'tree_visitors', 'tree_feedback']
      const stored = () => Promise.all(tables.map((table) => db.from(table).orderBy('id')))
      const before = await stored()
      // As whoever keeps the tree: the one that every route would answer.
      const send = (headers: Record<string, string>, asForm = false) => {
        const request = client
          .request(call.path, call.method)
          .header('cookie', passphraseCookieFor(tree))
          .header('x-device-key', FACTORY_DEVICE_KEY)
        for (const [header, value] of Object.entries(headers)) request.header(header, value)
        return asForm ? request.form(call.body as object) : request.json(call.body as object)
      }

      const fromElsewhere: Record<string, string>[] = [
        { 'sec-fetch-site': 'cross-site' },
        { 'sec-fetch-site': 'same-site' },
        { origin: 'https://example.org' },
      ]
      for (const headers of fromElsewhere) {
        const response = await send(headers)
        assert.equal(outcomeOf(response), '403 E_CROSS_SITE_REQUEST', JSON.stringify(headers))
        assert.isUndefined(response.header('set-cookie'))
      }
      // A form needs no permission of the browser to cross sites, so none is read.
      const form = await send({}, true)
      assert.equal(outcomeOf(form), '415 E_UNSUPPORTED_MEDIA_TYPE')
      assert.deepEqual(await stored(), before)
    })

  test('test_whoever_came_in_with_the_passphrase_keeps_the_tree_and_nobody_else_does', ({
    assert,
  }) => {
    assert.isTrue(keepsTheTree({ invitationId: null }))
    assert.isFalse(keepsTheTree({ invitationId: 7 }))
  })

  test('test_what_is_for_the_keeper_is_refused_to_a_session_from_a_link: {$self}')
    .with(routesFor('keeper'))
    .run(async ({ client, assert }, name) => {
      const { tree, rows } = await treeWithRows()
      const { invitation } = await inviteTo(tree)
      const ids = await rows()
      const stored = () =>
        Promise.all(['tree_visitors', 'tree_feedback'].map((table) => db.from(table).orderBy('id')))
      const before = await stored()

      const asGuest = await callRoute(
        client,
        treeRouteCall(name, tree.slug, ids),
        linkCookieFor(tree, invitation.id)
      )

      assert.equal(outcomeOf(asGuest), NOT_THE_KEEPER)
      asGuest.assertBody({
        code: 'E_KEEPER_ONLY',
        message: 'Only whoever keeps the tree may do this',
      })
      asGuest.assertHeader('cache-control', 'no-store')
      // Nothing of what visitors said is in the refusal, and nothing changed.
      assert.deepEqual(await stored(), before)
      const asKeeper = await callRoute(
        client,
        treeRouteCall(name, tree.slug, ids),
        unlockCookieFor(tree)
      )
      assert.equal(outcomeOf(asKeeper), WORKS[name])
    })

  test('test_the_summary_tells_its_keeper_and_nobody_else_that_they_keep_the_tree', async ({
    client,
    assert,
  }) => {
    const tree = await TreeFactory.create()
    const { invitation } = await inviteTo(tree)
    const summaryFor = async (cookie: string) => {
      const response = await client.get(`/api/v1/trees/${tree.slug}`).header('cookie', cookie)
      return response.body()
    }

    assert.propertyVal(await summaryFor(unlockCookieFor(tree)), 'keeper', true)
    assert.notProperty(await summaryFor(linkCookieFor(tree, invitation.id)), 'keeper')
    assert.notProperty(await summaryFor(''), 'keeper')
  })
})
