import { BRACES } from '../family.ts'
import { expect, test } from '../fixtures.ts'
import { openEveryPage } from '../pages.ts'
import { sayNotNow } from '../who.ts'

test.describe('J09 names that look like the blanks of a text', () => {
  test('test_a_family_named_with_braces_opens_every_page', async ({ page }) => {
    await page.goto(BRACES.path)
    await expect(page.getByTestId('unlock.name')).toHaveText('{{name}}')
    await page.getByTestId('unlock.passphrase').locator('input').fill(BRACES.passphrase)
    await page.getByTestId('unlock.submit').click()
    await sayNotNow(page)
    // Going to another address before the answer is here would cancel the unlocking.
    await expect(page.getByTestId('cover.ancestors')).toBeVisible()
    await openEveryPage(page, BRACES.path)
    await expect(page.getByTestId('person.header')).toContainText('{{')

    await page.goto(`${BRACES.path}/buscar`)
    const field = page.getByTestId('search.field').locator('input')
    await field.fill('{{text}}')
    await expect(page.getByTestId('search.none')).toContainText('«{{text}}»')

    await field.fill('name')
    await expect(page.getByTestId('people.person').first()).toContainText('{{name}}')
  })
})
