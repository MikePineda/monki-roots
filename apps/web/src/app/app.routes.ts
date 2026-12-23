import type { Routes } from '@angular/router'
import { THREAD_PATH, THREAD_PATH_IN_ENGLISH } from './domain/thread/thread_path'
import {
  PERSON_PATH,
  PERSON_PATH_IN_ENGLISH,
  SEARCH_PATH,
  SEARCH_PATH_IN_ENGLISH,
  WHO_PATH,
  WHO_PATH_IN_ENGLISH,
} from './domain/address/tree_path'

/** The ui-kit page, for development only. */
export const KIT_PATH = '__kit'

/**
 * Every page is lazy. The shell frames the pages outside a tree and
 * `/t/:slug` frames the pages of one; an unknown path goes home. `view` is
 * the catalog key of what the tab of a page says: never who it is about.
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
          data: { view: 'cover.title' },
          loadComponent: () => import('./features/cover/cover.page'),
        },
        {
          path: THREAD_PATH,
          data: { view: 'thread.title' },
          loadComponent: () => import('./features/thread/thread.page'),
        },
        { path: THREAD_PATH_IN_ENGLISH, redirectTo: THREAD_PATH },
        {
          path: `${PERSON_PATH}/:personId`,
          data: { view: 'person.title' },
          loadComponent: () => import('./features/person/person.page'),
        },
        { path: `${PERSON_PATH_IN_ENGLISH}/:personId`, redirectTo: `${PERSON_PATH}/:personId` },
        {
          path: SEARCH_PATH,
          data: { view: 'search.title' },
          loadComponent: () => import('./features/search/search.page'),
        },
        { path: SEARCH_PATH_IN_ENGLISH, redirectTo: SEARCH_PATH },
        {
          path: WHO_PATH,
          data: { view: 'who.title' },
          loadComponent: () => import('./features/search/who.page'),
        },
        { path: WHO_PATH_IN_ENGLISH, redirectTo: WHO_PATH },
      ],
    },
    { path: '**', redirectTo: '' },
  ]
}
