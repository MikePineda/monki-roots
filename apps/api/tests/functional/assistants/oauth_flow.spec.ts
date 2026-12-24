import { test } from '@japa/runner'
import type { OAuthClientProvider } from '@modelcontextprotocol/client'
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client'
import { syntheticTree } from '@monkiroots/shared/testing'
import { FACTORY_PASSPHRASE, TreeFactory } from '#database/factories/tree_factory'
import { decide, LOCAL_CALLBACK, ORIGIN, RESOURCE } from '#tests/support/assistants'
import { TreeFiles } from '#tests/support/tree_files'

test.group('Assistants: discovery', () => {
  test('test_the_resource_says_who_gives_access_to_it: {$self}')
    .with(['/.well-known/oauth-protected-resource/mcp', '/.well-known/oauth-protected-resource'])
    .run(async ({ assert, client }, path) => {
      const response = await client.get(path)

      response.assertStatus(200)
      assert.include(response.header('content-type'), 'application/json')
      response.assertHeader('cache-control', 'no-store')
      assert.deepInclude(response.body(), {
        resource: RESOURCE,
        authorization_servers: [ORIGIN],
        scopes_supported: ['read'],
        bearer_methods_supported: ['header'],
      })
    })

  test('test_the_authorization_server_describes_itself', async ({ client }) => {
    const response = await client.get('/.well-known/oauth-authorization-server')

    response.assertStatus(200)
    response.assertHeader('cache-control', 'no-store')
    response.assertBody({
      issuer: ORIGIN,
      authorization_endpoint: `${ORIGIN}/api/oauth/authorize`,
      token_endpoint: `${ORIGIN}/api/oauth/token`,
      registration_endpoint: `${ORIGIN}/api/oauth/register`,
      revocation_endpoint: `${ORIGIN}/api/oauth/revoke`,
      response_types_supported: ['code'],
      response_modes_supported: ['query'],
      grant_types_supported: ['authorization_code', 'refresh_token'],
      code_challenge_methods_supported: ['S256'],
      token_endpoint_auth_methods_supported: ['none'],
      revocation_endpoint_auth_methods_supported: ['none'],
      scopes_supported: ['read'],
      authorization_response_iss_parameter_supported: true,
    })
  })

  test('test_other_well_known_addresses_are_not_the_web_app: {$self}')
    .with(['/.well-known/openid-configuration', '/.well-known/oauth-authorization-server/mcp'])
    .run(async ({ client }, path) => {
      const response = await client.get(path).header('accept', 'text/html')

      response.assertStatus(404)
      response.assertBodyContains({ code: 'E_ROUTE_NOT_FOUND' })
    })
})

test.group('Assistants: a real client', () => {
  test('test_it_finds_registers_asks_and_reads_the_tree: {$self}')
    .with(['legacy', 'auto'] as const)
    .run(async ({ assert, client, cleanup }, mode) => {
      const files = await TreeFiles.create()
      cleanup(() => files.remove())
      const tree = await TreeFactory.merge({ assistantsAllowed: true }).create()
      await files.import(tree, syntheticTree())

      // What a program keeps between its steps. Nothing about the server is told to it.
      const kept: Record<string, any> = {}
      let consentPage: URL | undefined
      const provider: OAuthClientProvider = {
        redirectUrl: LOCAL_CALLBACK,
        clientMetadata: { client_name: 'Quimbo desk', redirect_uris: [LOCAL_CALLBACK] },
        clientInformation: () => kept.client,
        saveClientInformation: (information) => void (kept.client = information),
        tokens: () => kept.tokens,
        saveTokens: (tokens) => void (kept.tokens = tokens),
        redirectToAuthorization: (url) => void (consentPage = url),
        saveCodeVerifier: (verifier) => void (kept.verifier = verifier),
        codeVerifier: () => kept.verifier,
        saveDiscoveryState: (state) => void (kept.discovery = state),
        discoveryState: () => kept.discovery,
      }
      const transportOf = () =>
        new StreamableHTTPClientTransport(new URL(RESOURCE), { authProvider: provider })
      const newClient = () =>
        new Client({ name: 'japa', version: '1.0.0' }, { versionNegotiation: { mode } })

      const first = transportOf()
      await assert.rejects(() => newClient().connect(first))
      assert.equal(consentPage?.pathname, '/api/oauth/authorize')
      const parked = await client.get(consentPage!.href.slice(ORIGIN.length)).redirects(0)
      const requestId = new URL(parked.header('location')!).searchParams.get('request')!
      const decision = await decide(client, requestId, 'approve', {
        ...{ tree: tree.slug, passphrase: FACTORY_PASSPHRASE },
      })
      const back = new URL(decision.body().redirectUrl)
      assert.equal(back.searchParams.get('iss'), ORIGIN)
      await first.finishAuth(back.searchParams)

      const assistant = newClient()
      await assistant.connect(transportOf())
      const { tools } = await assistant.listTools()
      const overview = await assistant.callTool({ name: 'get_tree_overview', arguments: {} })
      await assistant.close()

      assert.isAbove(tools.length, 10)
      assert.isNotTrue(overview.isError)
      assert.equal((overview.structuredContent as any).persons, 300)
    })
})
