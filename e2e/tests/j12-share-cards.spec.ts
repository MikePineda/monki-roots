import { readFile } from 'node:fs/promises'
import type { Page } from '@playwright/test'
import {
  expectLargeTargets,
  expectNoOverflow,
  expectNoSeriousViolations,
} from '../accessibility.ts'
import { FAMILY, UNLOCKED_STATE } from '../family.ts'
import { expect, test } from '../fixtures.ts'
import { shareAction } from '../navigation.ts'
import { readPng } from '../png.ts'
import { LANGUAGES, prefer, THEMES } from '../preferences.ts'
import { violationsOf } from '../violations.ts'

const FACTS = `${FAMILY.path}/datos`

/**
 * What the page around a card may fetch at any moment, whatever the card says: files that
 * are the same for everybody. On a slow machine they can come after the sheet is open.
 */
const STATIC_FILES = [
  // The icons of the page, of its navigation and of the sheet are parts of this one file.
  '/sprite/icons.svg',
  // The interface and the display fonts, which the page and the sheet are written in.
  '/fonts/nunito-sans-latin-opsz-normal.woff2',
  '/fonts/fraunces-latin-full-normal.woff2',
  // Italics: the "Tú" at the mouth of the river on the cover, and legendary names.
  '/fonts/fraunces-latin-full-italic.woff2',
  // The two faces of the card itself.
  '/fonts/source-sans-3-latin-wght-normal.woff2',
  '/fonts/libre-caslon-condensed-latin-wght-normal.woff2',
  // The shapes of the countries, which the page of the map and its card draw.
  '/geo/world.json',
]

/**
 * From now on, every request that could tell something: another origin, `/api`, a query, a
 * body or a method that is not GET. Only a plain GET of one of `STATIC_FILES` tells nothing.
 */
function tellingRequests(page: Page): string[] {
  const { origin } = new URL(page.url())
  const harmless = STATIC_FILES.map((path) => `GET ${origin}${path}`)
  const telling: string[] = []
  page.on('request', (request) => {
    // `blob:` and `data:` stay on the device.
    if (!request.url().startsWith('http')) return
    const body = request.postData() === null ? '' : ' with a body'
    const asked = `${request.method()} ${request.url()}${body}`
    if (!harmless.includes(asked)) telling.push(asked)
  })
  return telling
}

/**
 * WebKit on Apple systems adds this to the PNG of every canvas, and it is all it may add:
 * three fields, the same in every card. Colour space sRGB, 1080 wide (438), and 1350
 * (546) or, for a story, 1920 (780) high.
 */
const appleExif = (height: '546' | '780') =>
  [
    '4d4d002a00000008',
    '000187690004000000010000001a00000000',
    '0003',
    'a00100030000000100010000',
    'a00200040000000100000438',
    `a00300040000000100000${height}`,
    '00000000',
  ].join('')

const sheet = (page: Page) => page.getByRole('dialog')
const preview = (page: Page) => page.getByTestId('share.card').getByRole('img')
/** The button of the first fact that has one. */
const share = (page: Page) => page.getByTestId('facts.card').getByTestId('share.open').first()

/** What the device offers does not depend on the machine that runs the suite. */
async function deviceSharing(page: Page, sharesFiles: boolean) {
  await page.addInitScript((canShare) => {
    const copied: string[] = []
    const shared: string[] = []
    const texts: string[] = []
    Object.assign(globalThis, { copied, shared, texts })
    Object.defineProperties(navigator, {
      canShare: { value: () => canShare },
      share: {
        value: async ({ files, ...rest }: ShareData) => {
          shared.push(...files!.map(({ name }) => name), ...Object.keys(rest))
          texts.push(rest.text ?? '')
          throw new DOMException('Dismissed', 'AbortError')
        },
      },
      clipboard: { value: { writeText: async (text: string) => copied.push(text) } },
    })
  }, sharesFiles)
}

const seen = (page: Page, what: 'copied' | 'shared' | 'texts') =>
  page.evaluate((name) => (globalThis as unknown as Record<string, string[]>)[name], what)

async function savedImage(page: Page) {
  const downloading = page.waitForEvent('download')
  await page.getByTestId('share.save').click()
  const download = await downloading
  return { name: download.suggestedFilename(), file: await readFile(await download.path()) }
}

/**
 * Opens a page and waits until it has read who has a portrait, which it does once and after
 * the tree is on screen. A card that read it again would be told.
 */
async function openAndSettle(page: Page, path: string) {
  const index = page.waitForResponse(
    (response) => new URL(response.url()).pathname === `${FAMILY.api}/portraits`
  )
  await page.goto(path)
  await index
}

async function openCard(page: Page) {
  await page.goto(FACTS)
  await share(page).click()
  await expect(preview(page)).toBeVisible()
}

test.describe('J12 cards to share', () => {
  test.use({ storageState: UNLOCKED_STATE })

  test('test_a_relative_sends_a_fact_to_the_family', async ({ page }) => {
    const violations = await violationsOf(page)
    await deviceSharing(page, true)
    await openAndSettle(page, FACTS)
    await expect(share(page)).toBeVisible()
    const requests = tellingRequests(page)

    await share(page).click()
    await expect(preview(page)).toBeVisible()
    const alt = (await preview(page).getAttribute('alt'))!
    expect(alt).toContain('Del árbol de mi familia')

    // A dismissed share says nothing and changes nothing.
    await page.getByTestId('share.send').click()
    expect(await seen(page, 'shared')).toEqual(['dato-familiar.png', 'text'])
    await expect(page.getByTestId('share.notice')).toHaveText('')

    const { name, file } = await savedImage(page)
    expect(name).toBe('dato-familiar.png')
    const { width, height, chunks, exif } = readPng(file)
    expect([width, height]).toEqual([1080, 1350])
    // No text, no time, no camera data: only what an image needs.
    const plain = ['IHDR', 'sRGB', 'gAMA', 'cHRM', 'iCCP', 'sBIT', 'pHYs', 'IDAT', 'IEND']
    expect(chunks.filter((chunk) => !plain.includes(chunk) && chunk !== 'eXIf')).toEqual([])
    expect([null, appleExif('546')]).toContain(exif)

    await page.getByTestId('share.copy').click()
    await expect(page.getByTestId('share.notice')).toHaveText('Texto copiado.')
    const [text] = await seen(page, 'copied')
    for (const line of text.split('\n')) expect(alt).toContain(line)
    expect(`${text} ${alt}`).not.toMatch(/https?:|127\.0\.0\.1|\/t\//)

    expect(requests).toEqual([])
    // Neither the preview, the share nor the download needs more than the policy gives.
    expect(await preview(page).evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(1080)
    expect(violations).toEqual([])
    await page.keyboard.press('Escape')
    await expect(sheet(page)).toBeHidden()
    await expect(share(page)).toBeFocused()
  })

  test('test_a_fan_goes_to_a_story_with_a_text_and_a_link', async ({ page }) => {
    const violations = await violationsOf(page)
    await deviceSharing(page, true)
    await openAndSettle(page, `${FAMILY.path}/mi-gente/abanico`)
    const action = await shareAction(page, 'fan.share')
    await expect(action).toBeVisible()
    const requests = tellingRequests(page)

    await action.click()
    await expect(preview(page)).toBeVisible()
    const post = readPng((await savedImage(page)).file)
    expect([post.width, post.height]).toEqual([1080, 1350])
    await page.getByTestId('share.format.story').click()
    // The other image takes the place of the first one when it is drawn.
    await expect(preview(page)).toHaveAttribute('height', '1920')
    await expect(page.getByTestId('share.save')).toBeEnabled()
    const story = readPng((await savedImage(page)).file)
    expect([story.width, story.height]).toEqual([1080, 1920])
    expect([null, appleExif('780')]).toContain(story.exif)
    const alt = (await preview(page).getAttribute('alt'))!
    expect(alt).toMatch(/Conozco a \d+ de mis \d+ antepasados/)

    // No address until the sender asks for one, and then only in the text.
    const link = page.getByTestId('share.link')
    await expect(link).toHaveAttribute('aria-checked', 'false')
    await page.getByTestId('share.send').click()
    await link.click()
    await page.getByTestId('share.send').click()
    const caption = 'Mira lo que encontré en el árbol de la familia.'
    const cover = `${new URL(page.url()).origin}${FAMILY.path}`
    expect(await seen(page, 'texts')).toEqual([caption, `${caption}\n${cover}`])
    await page.getByTestId('share.copyMessage').click()
    await expect(page.getByTestId('share.notice')).toHaveText('Texto copiado.')
    expect(await seen(page, 'copied')).toEqual([`${caption}\n${cover}`])
    expect(alt).not.toContain('/t/')

    // The image can go alone.
    await page.getByTestId('share.text').click()
    await page.getByTestId('share.send').click()
    const file = 'dato-familiar.png'
    expect(await seen(page, 'shared')).toEqual([file, 'text', file, 'text', file])

    expect(requests).toEqual([])
    expect(violations).toEqual([])
    // What was chosen is remembered, for any tree.
    await page.goto(FACTS)
    await share(page).click()
    await expect(preview(page)).toHaveAttribute('height', '1920')
    await expect(page.getByTestId('share.link')).toHaveAttribute('aria-checked', 'true')
    await expect(page.getByTestId('share.text')).toHaveAttribute('aria-checked', 'false')
  })

  test('test_my_tree_goes_in_five_cards', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 })
    await deviceSharing(page, true)
    await openAndSettle(page, FAMILY.path)
    await expect(page.getByTestId('cover.shareSet')).toHaveText('Mi árbol en 5 tarjetas')
    const requests = tellingRequests(page)
    await page.getByTestId('cover.shareSet').click()
    await expect(page.getByTestId('share.position')).toHaveText('Tarjeta 1 de 5')
    await expect(page.getByTestId('share.sendAll')).toBeEnabled()
    await page.getByTestId('share.sendAll').click()

    const files = [1, 2, 3, 4, 5].map((at) => `dato-familiar-${at}.png`)
    expect(await seen(page, 'shared')).toEqual([...files, 'text'])
    expect(requests).toEqual([])

    await page.getByTestId('share.next').click()
    await expect(page.getByTestId('share.position')).toHaveText('Tarjeta 2 de 5')
    await expectNoOverflow(page, 'five cards')
    await expectLargeTargets(page)
    await expectNoSeriousViolations(page)
  })

  test('test_a_request_that_tells_something_would_be_noticed', async ({ page }) => {
    await openAndSettle(page, FACTS)
    await expect(share(page)).toBeVisible()
    const requests = tellingRequests(page)
    const { origin } = new URL(page.url())
    const [icons] = STATIC_FILES
    await page.evaluate(async (path) => {
      await fetch(path)
      await fetch(`${path}?card=1`)
      await fetch(path, { method: 'POST', body: 'card' })
      await fetch('/api/health')
    }, icons)

    expect(requests).toEqual([
      `GET ${origin}${icons}?card=1`,
      `POST ${origin}${icons} with a body`,
      `GET ${origin}/api/health`,
    ])
  })

  test('test_the_image_is_the_same_in_both_themes', async ({ page, context }) => {
    const images: Buffer[] = []
    for (const theme of THEMES) {
      const visit = theme === 'light' ? page : await context.newPage()
      await prefer(visit, 'es', theme)
      await openCard(visit)
      await expect(visit.locator('html')).toHaveAttribute('data-theme', theme)
      images.push((await savedImage(visit)).file)
    }
    expect(images[0].equals(images[1])).toBe(true)
  })

  test('test_a_browser_that_cannot_share_files_saves_the_image', async ({ page }) => {
    await deviceSharing(page, false)
    await openCard(page)

    await expect(page.getByTestId('share.send')).toHaveCount(0)
    expect(readPng((await savedImage(page)).file).width).toBe(1080)
  })

  test('test_the_card_at_200_percent_still_fits', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await deviceSharing(page, true)
    await openCard(page)
    await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))
    await expectNoOverflow(page, 'share')
    await page.getByTestId('share.copy').click()
    await expect(page.getByTestId('share.notice')).toBeVisible()
  })

  test('test_every_other_source_of_cards_opens_its_card', async ({ page }) => {
    // The card of a page is in its "Más opciones"; the fact of the day has a button of its own.
    const OF_AN_ITEM = ['cover.shareFact']
    for (const [path, id] of [
      ['', 'cover.shareNumbers'],
      ['', 'cover.shareFact'],
      ['/tiempo/la-linea', 'thread.share'],
      ['/lugares/mapa', 'map.share'],
      ['/mi-gente/abanico', 'fan.share'],
      ['/tiempo/quien-vivia', 'timeline.share'],
      ['/tiempo/donde-se-corta', 'lineEnds.share'],
      ['/apellidos', 'surnames.share'],
      ['/mi-gente/cielo', 'sky.share'],
    ]) {
      await page.goto(`${FAMILY.path}${path}`)
      const action = OF_AN_ITEM.includes(id)
        ? page.getByTestId(id).getByRole('button')
        : await shareAction(page, id)
      await action.click()
      await expect(preview(page), id).toBeVisible()
    }
  })

  test('test_an_open_surname_and_an_ancestor_have_a_card', async ({ page }) => {
    await page.goto(`${FAMILY.path}/apellidos`)
    await page.getByTestId('surnames.ranked').first().click()
    await page.getByTestId('surnames.shareOne').getByRole('button').click()
    await expect(preview(page)).toBeVisible()

    await page.goto(`${FAMILY.path}/tiempo/la-linea`)
    await page.getByTestId('thread.person').last().getByRole('link').click()
    await page.getByTestId('person.share').getByRole('button').click()
    await expect(preview(page)).toHaveAttribute('alt', /^Mi /)
  })

  for (const language of LANGUAGES) {
    for (const theme of THEMES) {
      test(`test_the_card_is_accessible_and_fits_360_px: ${language}, ${theme}`, async ({
        page,
      }) => {
        await page.setViewportSize({ width: 360, height: 740 })
        await prefer(page, language, theme)
        await deviceSharing(page, true)
        await openCard(page)

        await expect(page.locator('html')).toHaveAttribute('lang', language)
        // Shown as it is, not stretched.
        const box = (await preview(page).boundingBox())!
        expect(box.width / box.height).toBeCloseTo(4 / 5, 1)
        await expectNoOverflow(page, `${language} ${theme}`)
        await expectLargeTargets(page)
        await expectNoSeriousViolations(page)

        await page.getByTestId('share.format.story').click()
        await expect(preview(page)).toHaveAttribute('height', '1920')
        const tall = (await preview(page).boundingBox())!
        expect(tall.width / tall.height).toBeCloseTo(9 / 16, 1)
        await expectNoOverflow(page, `${language} ${theme} story`)
      })
    }
  }
})
