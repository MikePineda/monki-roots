import type { Routes } from '@angular/router'

/** The ui-kit page, for development only. */
export const KIT_PATH = '__kit'

/** Every page is lazy and framed by the shell; an unknown path goes home. */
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
        { path: '**', redirectTo: '' },
      ],
    },
  ]
}
