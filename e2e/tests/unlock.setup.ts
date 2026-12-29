import { writeFileSync } from 'node:fs'
import { expect, test as setup } from '@playwright/test'
import {
  entryFamily,
  entryKeeperState,
  FAMILY,
  FIRST_VISIT_STATE,
  UNLOCKED_STATE,
  VIEWER_KEY,
} from '../family.ts'

/**
 * Once for the whole run: a few attempts per minute is all a client gets. It
 * needs no browser, so it runs whatever the one under test is.
 */
setup('unlock the family tree', async ({ request, baseURL }) => {
  const response = await request.post(`${FAMILY.api}/unlock`, {
    data: { passphrase: FAMILY.passphrase },
  })
  expect(response.status()).toBe(200)
  const { cookies } = await request.storageState()
  // WebKit would not send a `Secure` cookie over plain http.
  const plain = cookies.map((cookie) => ({ ...cookie, secure: false }))
  writeFileSync(FIRST_VISIT_STATE, JSON.stringify({ cookies: plain, origins: [] }))
  // "Not now", as the app writes it (`NOBODY_CHOSEN`): the tree is seen as its root.
  const answered = { origin: baseURL!, localStorage: [{ name: VIEWER_KEY, value: '' }] }
  writeFileSync(UNLOCKED_STATE, JSON.stringify({ cookies: plain, origins: [answered] }))
})

/** One after the other: several at once spend the attempts of a client before any comes back. */
setup(
  'unlock the trees that relatives come into by a link',
  async ({ playwright, baseURL }, info) => {
    for (const { name } of info.config.projects.filter((project) => project.name !== 'unlock')) {
      const family = entryFamily(name)
      const device = await playwright.request.newContext({ baseURL })
      const response = await device.post(`${family.api}/unlock`, {
        data: { passphrase: family.passphrase },
      })
      expect(response.status()).toBe(200)
      const { cookies } = await device.storageState()
      await device.dispose()
      const plain = cookies.map((cookie) => ({ ...cookie, secure: false }))
      const answered = { origin: baseURL!, localStorage: [{ name: family.viewerKey, value: '' }] }
      writeFileSync(entryKeeperState(name), JSON.stringify({ cookies: plain, origins: [answered] }))
    }
  }
)
