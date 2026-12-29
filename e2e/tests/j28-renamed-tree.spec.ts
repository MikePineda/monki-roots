import { dirname, join } from 'node:path'
import { ace } from '../owner_commands.ts'
import { expect, test } from '../fixtures.ts'
import { kept } from '../kept.ts'

/** The first person of every synthetic tree. */
const ROOT = 'S000001'

test.use({ storageState: { cookies: [], origins: [] } })

test.describe('J28 a tree that gets another address and another name', () => {
  test('test_the_old_address_leaves_nothing_on_a_device_and_the_new_one_opens_without_a_passphrase', async ({
    page,
  }, { project }) => {
    const [before, after] = [`before-${project.name}`, `after-${project.name}`]
    const document = join(dirname(process.env.DB_PATH!), 'family.json')
    await ace('tree:create', before, '--name=Fizzlemoor Glimworth', `--root=${ROOT}`)
    await ace('tree:import', before, document)
    await page.goto(`/t/${before}`)
    await expect(page.getByTestId('unlock.name')).toHaveText('Fizzlemoor Glimworth')
    await page.getByTestId('unlock.passphrase').locator('input').fill(process.env.TREE_PASSPHRASE!)
    await page.getByTestId('unlock.submit').click()
    await expect.poll(async () => (await kept(page)).records).toEqual([before])

    // The server goes on running.
    await ace('tree:rename', before, `--slug=${after}`, '--name=Our tree')

    await page.goto(`/t/${before}`)
    await expect(page.getByTestId('tree.notFound')).toBeVisible()
    await expect(page.getByText('Fizzlemoor')).toHaveCount(0)
    await expect.poll(() => kept(page)).toEqual({ records: [], trees: null, viewers: [] })
    expect(await page.evaluate(() => JSON.stringify({ ...localStorage }))).not.toContain(before)

    // Another tree takes the old address: this device has to open it like any other.
    await ace('tree:create', before, '--name=The Quimbos', `--root=${ROOT}`)
    await page.goto(`/t/${before}`)
    await expect(page.getByTestId('unlock.name')).toHaveText('The Quimbos')

    await page.goto(`/t/${after}`)
    await expect.poll(async () => (await kept(page)).records).toEqual([after])
    await expect(page.getByTestId('unlock.name')).toHaveCount(0)
    await expect(page).toHaveTitle(/Our tree/)
    const { trees } = await kept(page)
    expect(trees).toContain('Our tree')
    expect(trees).not.toContain('Fizzlemoor')
  })
})
