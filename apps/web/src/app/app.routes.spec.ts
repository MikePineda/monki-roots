import { KIT_PATH, appRoutes } from './app.routes'

const paths = (devMode: boolean) =>
  appRoutes(devMode).flatMap((route) => route.children?.map((child) => child.path) ?? [])

describe('routes', () => {
  it('test_kit_page_exists_in_development_only', () => {
    expect(paths(true)).toContain(KIT_PATH)
    expect(paths(false)).not.toContain(KIT_PATH)
  })

  it('test_every_page_is_lazy', () => {
    const [shell] = appRoutes(true)
    const pages = [shell, ...(shell.children ?? [])].filter(
      (route) => route.redirectTo === undefined
    )

    expect(pages.length).toBeGreaterThan(1)
    for (const page of pages) {
      expect(page.component).toBeUndefined()
      expect(page.loadComponent).toBeDefined()
    }
  })
})
