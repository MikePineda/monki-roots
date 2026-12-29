import { createHash, randomBytes } from 'node:crypto'
import type { APIRequestContext, Page } from '@playwright/test'
import {
  expectLargeTargets,
  expectNoOverflow,
  expectNoSeriousViolations,
} from '../accessibility.ts'
import { FAMILY, UNLOCKED_STATE } from '../family.ts'
import { expect, test } from '../fixtures.ts'
import { openYou } from '../navigation.ts'
import { LANGUAGES, prefer, THEMES } from '../preferences.ts'

/** An assistant on this computer: the only one whose answers stay in it. */
async function askForAccess(page: Page, request: APIRequestContext, origin: string) {
  const callback = `${origin}/callback`
  const registered = await request.post('/api/oauth/register', {
    data: { client_name: 'Quimbo chat', redirect_uris: [callback] },
  })
  expect(registered.status()).toBe(201)
  const { client_id: clientId } = (await registered.json()) as { client_id: string }
  const verifier = randomBytes(32).toString('base64url')
  const query = new URLSearchParams({
    ...{ response_type: 'code', client_id: clientId, redirect_uri: callback, state: 'fizz' },
    ...{ code_challenge: createHash('sha256').update(verifier).digest('base64url') },
    ...{ code_challenge_method: 'S256', resource: `${origin}/mcp` },
  })
  await page.goto(`/api/oauth/authorize?${query}`)
  await expect(page.getByTestId('connect.who')).toBeVisible()
  return { callback, clientId, verifier }
}

/** Presses a button and gives the address that the browser is sent back to. */
async function answer(page: Page, testId: string, callback: string): Promise<URL> {
  const [back] = await Promise.all([
    page.waitForRequest((request) => request.url().startsWith(`${callback}?`)),
    page.getByTestId(testId).click(),
  ])
  return new URL(back.url())
}

test.describe('J18 connecting an assistant', () => {
  test('test_an_owner_lets_an_assistant_read_the_tree', async ({ page, request, baseURL }) => {
    const { callback, clientId, verifier } = await askForAccess(page, request, baseURL!)
    await page.getByTestId('connect.address').locator('input').fill(FAMILY.path)
    const passphrase = page.getByTestId('connect.passphrase').locator('input')
    await passphrase.fill('not the passphrase')
    await page.getByTestId('connect.allow').click()
    await expect(page.getByTestId('connect.problem')).toContainText('No pudimos conectar ese árbol')

    await passphrase.fill(FAMILY.passphrase)
    const back = await answer(page, 'connect.allow', callback)

    expect(back.searchParams.get('state')).toBe('fizz')
    const token = await request.post('/api/oauth/token', {
      form: {
        ...{ grant_type: 'authorization_code', client_id: clientId, code_verifier: verifier },
        ...{ code: back.searchParams.get('code')!, redirect_uri: callback },
      },
    })
    expect(token.status()).toBe(200)
    const { access_token: accessToken } = (await token.json()) as { access_token: string }
    const call = { name: 'get_tree_overview', arguments: {} }
    const response = await request.post('/mcp', {
      headers: {
        authorization: `Bearer ${accessToken}`,
        accept: 'application/json, text/event-stream',
      },
      data: { jsonrpc: '2.0', id: 1, method: 'tools/call', params: call },
    })
    expect(response.status()).toBe(200)
    const { result } = (await response.json()) as {
      result: { structuredContent: { name: string; persons: number } }
    }
    expect(result.structuredContent.name).toBe(FAMILY.name)
    expect(result.structuredContent.persons).toBeGreaterThan(100)
  })

  test('test_somebody_else_cannot_answer_the_question', async ({
    page,
    request,
    baseURL,
    browser,
  }) => {
    await askForAccess(page, request, baseURL!)
    const stranger = await browser.newContext({ baseURL })
    const theirs = await stranger.newPage()

    await theirs.goto(page.url())

    await expect(theirs.getByTestId('connect.gone')).toBeVisible()
    await expect(theirs.getByTestId('connect.who')).toHaveCount(0)
    await stranger.close()
  })

  test('test_saying_no_goes_back_with_nothing', async ({ page, request, baseURL }) => {
    const { callback } = await askForAccess(page, request, baseURL!)

    const back = await answer(page, 'connect.deny', callback)

    expect(back.searchParams.get('error')).toBe('access_denied')
    expect(back.searchParams.has('code')).toBe(false)
  })
})

test.describe('J18 with the tree open', () => {
  test.use({ storageState: UNLOCKED_STATE })

  test('test_an_open_tree_is_offered_and_says_how_to_connect', async ({
    page,
    request,
    baseURL,
  }) => {
    await page.goto(FAMILY.path)
    await openYou(page)
    await expect(page.getByTestId('assistant.address')).toHaveText(`${baseURL}/mcp`)

    const { callback } = await askForAccess(page, request, baseURL!)
    await expect(page.getByTestId('connect.tree')).toHaveAttribute('aria-pressed', 'true')
    const back = await answer(page, 'connect.allow', callback)

    expect(back.searchParams.get('code')).toBeTruthy()
  })

  for (const theme of THEMES) {
    for (const language of LANGUAGES) {
      test(`test_both_pages_are_accessible_at_360_px_${theme}_${language}`, async ({
        page,
        request,
        baseURL,
      }) => {
        await page.setViewportSize({ width: 360, height: 740 })
        await prefer(page, language, theme)
        await askForAccess(page, request, baseURL!)
        await page.getByTestId('connect.otherTree').click()
        await expect(page.getByTestId('connect.passphrase')).toBeVisible()
        await expectNoOverflow(page, 'the consent page')
        await expectLargeTargets(page)
        await expectNoSeriousViolations(page)

        await page.goto(FAMILY.path)
        await openYou(page)
        await page.getByTestId('assistant.copy').scrollIntoViewIfNeeded()
        await expectNoOverflow(page, 'the page about whoever looks')
        await expectNoSeriousViolations(page)
      })
    }
  }
})
