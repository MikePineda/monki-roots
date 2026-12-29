import type { Routes, UrlSegment } from '@angular/router'
import { THREAD_PATH, THREAD_PATH_IN_ENGLISH } from './domain/thread/thread_path'
import {
  FACTS_PATH,
  FACTS_PATH_IN_ENGLISH,
  FAMILY_TREE_PATH,
  FAMILY_TREE_PATH_IN_ENGLISH,
  FAN_PATH,
  FAN_PATH_IN_ENGLISH,
  JOURNEY_PATH,
  JOURNEY_PATH_IN_ENGLISH,
  LINE_ENDS_PATH,
  LINE_ENDS_PATH_IN_ENGLISH,
  MAP_PATH,
  MAP_PATH_IN_ENGLISH,
  PERSON_PATH,
  PERSON_PATH_IN_ENGLISH,
  SEARCH_PATH,
  SEARCH_PATH_IN_ENGLISH,
  STAR_CHART_PATH,
  STAR_CHART_PATH_IN_ENGLISH,
  SURNAMES_PATH,
  SURNAMES_PATH_IN_ENGLISH,
  TIMELINE_PATH,
  TIMELINE_PATH_IN_ENGLISH,
  WHO_PATH,
  WHO_PATH_IN_ENGLISH,
} from './domain/address/tree_path'

/** Where the server sends the browser when an assistant asks to read a tree. */
export const CONNECT_PATH = 'connect'

/** The ui-kit page, for development only. */
export const KIT_PATH = '__kit'

/**
 * The layout primitives of the kit, each on a page of its own, outside the shell: a frame
 * needs the whole screen. Development only, as the kit is.
 */
const KIT_LAYOUT_ROUTES: Routes = [
  {
    path: `${KIT_PATH}/app-frame`,
    loadComponent: () => import('./features/kit/app_frame.page'),
  },
  { path: `${KIT_PATH}/split`, loadComponent: () => import('./features/kit/split.page') },
  { path: `${KIT_PATH}/columns`, loadComponent: () => import('./features/kit/columns.page') },
  {
    path: `${KIT_PATH}/first-visit-frame`,
    loadComponent: () => import('./features/kit/first_visit_frame.page'),
  },
]
export const KIT_LAYOUT_PATHS = KIT_LAYOUT_ROUTES.map((route) => route.path!)

/**
 * The fan around the viewer, or around the person behind it. One route for
 * both, so the page stays while its centre changes.
 */
export function fanRoute(segments: UrlSegment[]) {
  const [page, personId, ...rest] = segments
  if (page?.path !== FAN_PATH || rest.length > 0) return null
  return { consumed: segments, posParams: personId ? { personId } : undefined }
}

/**
 * Every page is lazy. The shell frames the pages outside a tree and
 * `/t/:slug` frames the pages of one; an unknown path goes home. `view` is
 * the catalog key of what the tab of a page says: never who it is about.
 */
export function appRoutes(devMode: boolean): Routes {
  return [
    ...(devMode ? KIT_LAYOUT_ROUTES : []),
    {
      path: '',
      loadComponent: () => import('./layouts/shell/shell.layout'),
      children: [
        {
          path: '',
          pathMatch: 'full',
          loadComponent: () => import('./features/home/home.page'),
        },
        {
          path: CONNECT_PATH,
          loadComponent: () => import('./features/connect/connect.page'),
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
          matcher: fanRoute,
          data: { view: 'fan.title' },
          loadComponent: () => import('./features/fan/fan.page'),
        },
        { path: FAN_PATH_IN_ENGLISH, redirectTo: FAN_PATH },
        { path: `${FAN_PATH_IN_ENGLISH}/:personId`, redirectTo: `${FAN_PATH}/:personId` },
        {
          path: SEARCH_PATH,
          data: { view: 'search.title' },
          loadComponent: () => import('./features/search/search.page'),
        },
        { path: SEARCH_PATH_IN_ENGLISH, redirectTo: SEARCH_PATH },
        {
          path: FACTS_PATH,
          data: { view: 'facts.title' },
          loadComponent: () => import('./features/facts/facts.page'),
        },
        { path: FACTS_PATH_IN_ENGLISH, redirectTo: FACTS_PATH },
        {
          path: LINE_ENDS_PATH,
          data: { view: 'lineEnds.title' },
          loadComponent: () => import('./features/line-ends/line_ends.page'),
        },
        { path: LINE_ENDS_PATH_IN_ENGLISH, redirectTo: LINE_ENDS_PATH },
        {
          path: TIMELINE_PATH,
          data: { view: 'timeline.title' },
          loadComponent: () => import('./features/timeline/timeline.page'),
        },
        { path: TIMELINE_PATH_IN_ENGLISH, redirectTo: TIMELINE_PATH },
        {
          path: MAP_PATH,
          data: { view: 'map.title' },
          loadComponent: () => import('./features/map/map.page'),
        },
        { path: MAP_PATH_IN_ENGLISH, redirectTo: MAP_PATH },
        {
          path: SURNAMES_PATH,
          data: { view: 'surnames.title' },
          loadComponent: () => import('./features/surnames/surnames.page'),
        },
        { path: SURNAMES_PATH_IN_ENGLISH, redirectTo: SURNAMES_PATH },
        {
          path: STAR_CHART_PATH,
          data: { view: 'sky.title' },
          loadComponent: () => import('./features/sky/sky.page'),
        },
        { path: STAR_CHART_PATH_IN_ENGLISH, redirectTo: STAR_CHART_PATH },
        {
          path: JOURNEY_PATH,
          data: { view: 'journey.title' },
          loadComponent: () => import('./features/journey/journey.page'),
        },
        { path: JOURNEY_PATH_IN_ENGLISH, redirectTo: JOURNEY_PATH },
        {
          path: WHO_PATH,
          data: { view: 'who.title' },
          loadComponent: () => import('./features/search/who.page'),
        },
        { path: WHO_PATH_IN_ENGLISH, redirectTo: WHO_PATH },
        {
          path: FAMILY_TREE_PATH,
          data: { view: 'familyTree.title' },
          loadComponent: () => import('./features/family-tree/family_tree.page'),
        },
        { path: FAMILY_TREE_PATH_IN_ENGLISH, redirectTo: FAMILY_TREE_PATH },
      ],
    },
    { path: '**', redirectTo: '' },
  ]
}
