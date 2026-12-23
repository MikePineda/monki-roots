import type { Page } from '@playwright/test'
import { FAMILY, UNLOCKED_STATE } from '../family.ts'
import { expect, test } from '../fixtures.ts'
import { openEveryPage } from '../pages.ts'
import { prefer, THEMES } from '../preferences.ts'

/** Tells what the browser refuses to do on any page from now on. */
async function violationsOf(page: Page): Promise<string[]> {
  const violations: string[] = []
  await page.exposeFunction('tellViolation', (violation: string) => violations.push(violation))
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (event) => {
      const { tellViolation } = window as unknown as { tellViolation: (text: string) => void }
      tellViolation(`${event.effectiveDirective} ${event.blockedURI} on ${location.pathname}`)
    })
  })
  return violations
}

test.describe('J11 content security policy', () => {
  test('test_the_built_shell_has_no_inline_script_or_handler', async ({ page, request }) => {
    const shell = await (await request.get('/')).text()
    expect(shell).toContain('<app-root')

    // Read by a parser on a page without our policy, so that nothing of it runs.
    const { inline, handlers, sources } = await page.evaluate((html) => {
      const built = new DOMParser().parseFromString(html, 'text/html')
      const scripts = [...built.querySelectorAll('script')]
      return {
        inline: scripts.filter((script) => !script.src).map((script) => script.outerHTML),
        handlers: [...built.querySelectorAll('*')].flatMap((element) =>
          element.getAttributeNames().filter((name) => name.startsWith('on'))
        ),
        sources: scripts.map((script) => script.getAttribute('src')),
      }
    }, shell)
    expect({ inline, handlers }).toEqual({ inline: [], handlers: [] })
    // The theme is chosen before the first paint, by a file.
    expect(sources[0]).toBe('theme-boot.js')
  })

  test('test_a_violation_would_be_noticed', async ({ page }) => {
    const violations = await violationsOf(page)
    await page.goto('/')
    await page.evaluate(() => {
      const script = document.createElement('script')
      script.textContent = 'document.title = "ran"'
      document.body.append(script)
    })

    await expect.poll(() => violations).toEqual(['script-src-elem inline on /'])
    await expect(page).not.toHaveTitle('ran')
  })

  test.describe('in an open tree', () => {
    test.use({ storageState: UNLOCKED_STATE })

    for (const theme of THEMES) {
      test(`test_no_page_breaks_the_policy_${theme}`, async ({ page, browserName }) => {
        test.slow()
        const violations = await violationsOf(page)
        await prefer(page, 'es', theme)
        await page.goto(FAMILY.path)
        if (browserName !== 'webkit') {
          // From here on the pages come from the service worker, policy included.
          await page.evaluate(() => navigator.serviceWorker.ready)
          await page.reload()
          await expect
            .poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null))
            .toBe(true)
        }

        await openEveryPage(page, FAMILY.path, async () => {
          const scheme = await page.evaluate(
            () => getComputedStyle(document.documentElement).colorScheme
          )
          expect(scheme).toBe(theme)
        })
        expect(violations).toEqual([])
      })
    }
  })
})
