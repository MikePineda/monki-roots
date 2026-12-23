import { KIT_PATH, appRoutes } from './app.routes'

const paths = (devMode: boolean) =>
  appRoutes(devMode).flatMap((route) => route.children?.map((child) => child.path) ?? [])

describe('routes', () => {
  it('test_kit_page_exists_in_development_only', () => {
    expect(paths(true)).toContain(KIT_PATH)
    expect(paths(false)).not.toContain(KIT_PATH)
  })

  it('test_an_unknown_path_goes_home', () => {
    expect(appRoutes(false).at(-1)).toEqual({ path: '**', redirectTo: '' })
  })

  it('test_every_page_is_lazy', () => {
    const pages = appRoutes(true)
      .flatMap((route) => [route, ...(route.children ?? [])])
      .filter((route) => route.redirectTo === undefined)

    expect(pages.length).toBeGreaterThan(4)
    for (const page of pages) {
      expect(page.component).toBeUndefined()
      expect(page.loadComponent).toBeDefined()
    }
  })
})
