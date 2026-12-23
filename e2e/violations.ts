import type { Page } from '@playwright/test'

/** Of the content security policy: tells what the browser refuses to do on any page from now on. */
export async function violationsOf(page: Page): Promise<string[]> {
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
