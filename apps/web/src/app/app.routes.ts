import type { Routes } from '@angular/router'

/** The ui-kit page, for development only. */
export const KIT_PATH = '__kit'

/**
 * Every page is lazy. The shell frames the pages outside a tree and
 * `/t/:slug` frames the pages of one; an unknown path goes home.
 */
export function appRoutes(devMode: boolean): Routes {
  return [
    {
      path: '',
      loadComponent: () => import('./layouts/shell/shell.layout'),
      children: [
        {
          path: '',
          pathMatch: 'full',
          loadComponent: () => import('./features/home/home.page'),
        },
        ...(devMode
          ? [{ path: KIT_PATH, loadComponent: () => import('./features/kit/kit.page') }]
          : []),
      ],
    },
    {
      path: 't/:slug',
      loadComponent: () => import('./layouts/tree/tree.layout'),
      children: [
        {
          path: '',
          pathMatch: 'full',
          loadComponent: () => import('./features/cover/cover.page'),
        },
      ],
    },
    { path: '**', redirectTo: '' },
  ]
}
