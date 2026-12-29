import { appSources } from '../testing/app-sources'
import { KIT_LAYOUT_PATHS, KIT_PATH, appRoutes } from './app.routes'

const paths = (devMode: boolean) =>
  appRoutes(devMode).flatMap((route) => route.children?.map((child) => child.path) ?? [])

describe('routes', () => {
  it('test_kit_page_exists_in_development_only', () => {
    expect(paths(true)).toContain(KIT_PATH)
    expect(paths(false)).not.toContain(KIT_PATH)
  })

  it('test_each_layout_primitive_has_its_kit_page_outside_the_shell_in_development_only', () => {
    // A frame needs the whole screen: inside the shell it would be a frame in a frame.
    const outside = (devMode: boolean) => appRoutes(devMode).map((route) => route.path)
    const primitives = appSources()
      .filter(({ path }) =>
        /^shared\/ui\/(?:app-frame|split|columns|first-visit-frame)\//.test(path)
      )
      .flatMap(({ text }) =>
        [...text.matchAll(/selector:\s*'rt-([\w-]+)/g)].map(([, name]) => name)
      )

    expect(primitives.sort()).toEqual(['app-frame', 'columns', 'first-visit-frame', 'split'])
    expect([...KIT_LAYOUT_PATHS].sort()).toEqual(primitives.map((name) => `${KIT_PATH}/${name}`))
    for (const path of KIT_LAYOUT_PATHS) {
      expect(outside(true), path).toContain(path)
      expect(outside(false), path).not.toContain(path)
      expect(paths(true), path).not.toContain(path)
    }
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
