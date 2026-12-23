import { writeFileSync } from 'node:fs'
import { expect, test as setup } from '@playwright/test'
import { FAMILY, UNLOCKED_STATE } from '../family.ts'

/**
 * Once for the whole run: a few attempts per minute is all a client gets. It
 * needs no browser, so it runs whatever the one under test is.
 */
setup('unlock the family tree', async ({ request }) => {
  const response = await request.post(`${FAMILY.api}/unlock`, {
    data: { passphrase: FAMILY.passphrase },
  })
  expect(response.status()).toBe(200)
  const { cookies, origins } = await request.storageState()
  // WebKit would not send a `Secure` cookie over plain http.
  const plain = cookies.map((cookie) => ({ ...cookie, secure: false }))
  writeFileSync(UNLOCKED_STATE, JSON.stringify({ cookies: plain, origins }))
})
