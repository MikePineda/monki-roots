import { FAMILY, UNLOCKED_STATE } from '../family.ts'
import { expect, test } from '../fixtures.ts'
import { kept } from '../kept.ts'

test.describe('J10 closing a tree', () => {
  test.use({ storageState: UNLOCKED_STATE })

  test('test_a_tree_closed_in_one_tab_is_closed_in_the_other', async ({ page: here, context }) => {
    const there = await context.newPage()
    for (const page of [here, there]) {
      await page.goto(FAMILY.path)
      await expect(page.getByTestId('cover.generations')).toBeVisible()
    }
    await there.getByTestId('nav').getByRole('link', { name: 'Buscar' }).click()
    await there.getByTestId('search.field').locator('input').fill('glim')
    await expect(there.getByTestId('people.person').first()).toBeVisible()
    await expect.poll(async () => (await kept(there)).records).toHaveLength(1)

    const home = await context.newPage()
    await home.goto('/')
    const listed = home.getByRole('link', { name: FAMILY.name })
    await expect(listed).toBeVisible()

    await here.getByTestId('nav.more').click()
    await here.getByTestId('more.close').click()

    for (const page of [here, there]) {
      await expect(page.getByTestId('unlock.name')).toHaveText(FAMILY.name)
      await expect(page.getByTestId('people.person')).toHaveCount(0)
      await expect.poll(() => kept(page)).toEqual({ records: [], trees: null, viewers: [] })
    }
    await expect(home.getByTestId('home.empty')).toBeVisible()
    await expect(listed).toHaveCount(0)
    // Neither the browser's own copy of the entry has what was typed.
    expect(await there.evaluate(() => JSON.stringify(history.state))).not.toContain('glim')
  })
})
