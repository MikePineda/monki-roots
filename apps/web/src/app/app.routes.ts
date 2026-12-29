import { Injector, inject, runInInjectionContext } from '@angular/core'
import type { CanMatchFn, Route, Routes, UrlSegment } from '@angular/router'
import type { DestinationId } from './domain/address/destination'
import { OLD_ADDRESSES } from './domain/address/old_address'
import { ENTRY_LINK_PATH } from './domain/invitation/entry_link'
import { THREAD_PATH, THREAD_PATH_IN_ENGLISH } from './domain/thread/thread_path'
import {
  COUNTRIES_PATH,
  COUNTRIES_PATH_IN_ENGLISH,
  FACTS_PATH,
  FACTS_PATH_IN_ENGLISH,
  FAMILY_TREE_PATH,
  FAMILY_TREE_PATH_IN_ENGLISH,
  FAN_PATH,
  FAN_PATH_IN_ENGLISH,
  INBOX_PATH,
  INBOX_PATH_IN_ENGLISH,
  INVITATIONS_PATH,
  INVITATIONS_PATH_IN_ENGLISH,
  JOURNEY_PATH,
  JOURNEY_PATH_IN_ENGLISH,
  LINE_ENDS_PATH,
  LINE_ENDS_PATH_IN_ENGLISH,
  MAP_PATH,
  MAP_PATH_IN_ENGLISH,
  PEOPLE_LIST_PATH,
  PEOPLE_LIST_PATH_IN_ENGLISH,
  PEOPLE_PATH,
  PEOPLE_PATH_IN_ENGLISH,
  PERSON_PATH,
  PERSON_PATH_IN_ENGLISH,
  PLACES_PATH,
  PLACES_PATH_IN_ENGLISH,
  SEARCH_PATH,
  SEARCH_PATH_IN_ENGLISH,
  STAR_CHART_PATH,
  STAR_CHART_PATH_IN_ENGLISH,
  COMMON_SURNAMES_PATH,
  COMMON_SURNAMES_PATH_IN_ENGLISH,
  SURNAME_GENERATIONS_PATH,
  SURNAME_GENERATIONS_PATH_IN_ENGLISH,
  SURNAME_REACH_PATH,
  SURNAME_REACH_PATH_IN_ENGLISH,
  SURNAMES_PATH,
  SURNAMES_PATH_IN_ENGLISH,
  TIMELINE_PATH,
  TIMELINE_PATH_IN_ENGLISH,
  TIME_PATH,
  TIME_PATH_IN_ENGLISH,
  WHO_PATH,
  WHO_PATH_IN_ENGLISH,
  YOU_PATH,
  YOU_PATH_IN_ENGLISH,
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
 * The navigation of the kit in a frame of its own: the rail, the top line of each who can
 * look, the head of a page and the bottom navigation, as wide as the window. Development
 * only, and outside the shell as the layout primitives are.
 */
export const KIT_NAVIGATION_PATH = `${KIT_PATH}/navigation`

/**
 * Whoever was chosen in a drawing: `rt-person-peek` on a phone and `rt-person-panel` beside it
 * on a desktop. Both need a stage and the whole window.
 */
export const KIT_CHOSEN_PATH = `${KIT_PATH}/chosen`

const FAN_SEGMENTS = FAN_PATH.split('/')

/**
 * The fan around the viewer, or around the person behind it. One route for
 * both, so the page stays while its centre changes.
 */
export function fanRoute(segments: UrlSegment[]) {
  const [personId, ...rest] = segments.slice(FAN_SEGMENTS.length)
  const isFan = FAN_SEGMENTS.every((part, at) => segments[at]?.path === part)
  if (!isFan || rest.length > 0) return null
  return { consumed: segments, posParams: personId ? { personId } : undefined }
}

/**
 * For whoever keeps the tree; for anybody else the address has no page (`keeperRoute`). It
 * is loaded as the pages are: who keeps a tree is nothing the start of the app needs.
 */
const keeperOnly: CanMatchFn = async (...asked) => {
  const injector = inject(Injector)
  const { keeperRoute } = await import('./core/tree/keeper_route')
  return runInInjectionContext(injector, () => keeperRoute(...asked))
}

/** Another address of the same page: it leads there with whatever its query says. */
const alias = (path: string, home: string): Route => ({
  ...{ path, redirectTo: home },
  // The whole address, or what comes after it would be carried to the new one.
  pathMatch: 'full',
})

/**
 * A page of one of the five destinations. `mode` is its tab there, for a destination that
 * has tabs. `view` is the catalog key of what the tab of the browser says.
 */
function pageOf(
  destination: DestinationId,
  mode: string | null,
  view: string,
  page: Pick<Route, 'path' | 'matcher' | 'loadComponent' | 'pathMatch'>,
  more: Record<string, unknown> = {}
): Route {
  return { ...page, data: { view, destination, ...(mode === null ? {} : { mode }), ...more } }
}

/**
 * The pages of a tree: the five destinations (Inicio, Mi gente, Lugares, Tiempo, Apellidos)
 * with their modes under them, the pages reached from another, every English word, and
 * every address a page had before (`OLD_ADDRESSES`). A redirect is relative, so that the
 * query of an address goes with it.
 */
function treeRoutes(): Routes {
  return [
    pageOf(
      'home',
      null,
      'nav.home',
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () => import('./features/cover/cover.page'),
      },
      { wide: true }
    ),

    // Mi gente.
    alias(PEOPLE_PATH, FAN_PATH),
    pageOf(
      'people',
      'fan',
      'fan.title',
      {
        matcher: fanRoute,
        loadComponent: () => import('./features/fan/fan.page'),
      },
      { wide: true }
    ),
    pageOf(
      'people',
      'familyTree',
      'familyTree.title',
      {
        path: FAMILY_TREE_PATH,
        loadComponent: () => import('./features/family-tree/family_tree.page'),
      },
      { wide: true }
    ),
    pageOf(
      'people',
      'sky',
      'sky.title',
      { path: STAR_CHART_PATH, loadComponent: () => import('./features/sky/sky.page') },
      { wide: true }
    ),
    // The ancestors as rows: the table of the fan, and nothing to switch it with.
    pageOf(
      'people',
      'list',
      'nav.mode.list',
      { path: PEOPLE_LIST_PATH, loadComponent: () => import('./features/fan/fan.page') },
      { wide: true, look: 'table', lookIsSet: true }
    ),
    alias(PEOPLE_PATH_IN_ENGLISH, FAN_PATH),
    alias(FAN_PATH_IN_ENGLISH, FAN_PATH),
    alias(`${FAN_PATH_IN_ENGLISH}/:personId`, `${FAN_PATH}/:personId`),
    alias(FAMILY_TREE_PATH_IN_ENGLISH, FAMILY_TREE_PATH),
    alias(STAR_CHART_PATH_IN_ENGLISH, STAR_CHART_PATH),
    alias(PEOPLE_LIST_PATH_IN_ENGLISH, PEOPLE_LIST_PATH),

    // Lugares.
    alias(PLACES_PATH, MAP_PATH),
    pageOf(
      'places',
      'map',
      'map.title',
      { path: MAP_PATH, loadComponent: () => import('./features/map/map.page') },
      { wide: true }
    ),
    pageOf(
      'places',
      'journey',
      'journey.title',
      { path: JOURNEY_PATH, loadComponent: () => import('./features/journey/journey.page') },
      { wide: true }
    ),
    // The countries as rows: the table of the map, and nothing to switch it with.
    pageOf(
      'places',
      'countries',
      'nav.mode.countries',
      { path: COUNTRIES_PATH, loadComponent: () => import('./features/map/map.page') },
      { wide: true, look: 'table', lookIsSet: true }
    ),
    alias(PLACES_PATH_IN_ENGLISH, MAP_PATH),
    alias(MAP_PATH_IN_ENGLISH, MAP_PATH),
    alias(JOURNEY_PATH_IN_ENGLISH, JOURNEY_PATH),
    alias(COUNTRIES_PATH_IN_ENGLISH, COUNTRIES_PATH),

    // Tiempo.
    alias(TIME_PATH, THREAD_PATH),
    pageOf(
      'time',
      'thread',
      'thread.title',
      {
        path: THREAD_PATH,
        loadComponent: () => import('./features/thread/thread.page'),
      },
      { wide: true }
    ),
    pageOf(
      'time',
      'lineEnds',
      'lineEnds.title',
      {
        path: LINE_ENDS_PATH,
        loadComponent: () => import('./features/line-ends/line_ends.page'),
      },
      { wide: true }
    ),
    pageOf(
      'time',
      'timeline',
      'timeline.title',
      {
        path: TIMELINE_PATH,
        loadComponent: () => import('./features/timeline/timeline.page'),
      },
      { wide: true }
    ),
    alias(TIME_PATH_IN_ENGLISH, THREAD_PATH),
    alias(THREAD_PATH_IN_ENGLISH, THREAD_PATH),
    alias(LINE_ENDS_PATH_IN_ENGLISH, LINE_ENDS_PATH),
    alias(TIMELINE_PATH_IN_ENGLISH, TIMELINE_PATH),

    // Apellidos.
    pageOf(
      'surnames',
      'yours',
      'surnames.title',
      {
        path: SURNAMES_PATH,
        loadComponent: () => import('./features/surnames/surnames.page'),
      },
      { wide: true }
    ),
    pageOf(
      'surnames',
      'reach',
      'surnames.threads.title',
      {
        path: SURNAME_REACH_PATH,
        loadComponent: () => import('./features/surnames/surnames.page'),
      },
      { wide: true }
    ),
    pageOf(
      'surnames',
      'common',
      'surnames.ranking.title',
      {
        path: COMMON_SURNAMES_PATH,
        loadComponent: () => import('./features/surnames/surnames.page'),
      },
      { wide: true }
    ),
    pageOf(
      'surnames',
      'generations',
      'surnames.generations.title',
      {
        path: SURNAME_GENERATIONS_PATH,
        loadComponent: () => import('./features/surnames/surnames.page'),
      },
      { wide: true }
    ),
    alias(SURNAMES_PATH_IN_ENGLISH, SURNAMES_PATH),
    alias(SURNAME_REACH_PATH_IN_ENGLISH, SURNAME_REACH_PATH),
    alias(COMMON_SURNAMES_PATH_IN_ENGLISH, COMMON_SURNAMES_PATH),
    alias(SURNAME_GENERATIONS_PATH_IN_ENGLISH, SURNAME_GENERATIONS_PATH),

    // Reached from another page.
    {
      path: `${PERSON_PATH}/:personId`,
      data: { view: 'person.title', wide: true },
      loadComponent: () => import('./features/person/person.page'),
    },
    alias(`${PERSON_PATH_IN_ENGLISH}/:personId`, `${PERSON_PATH}/:personId`),
    {
      path: SEARCH_PATH,
      data: { view: 'search.title', wide: true, searches: true },
      loadComponent: () => import('./features/search/search.page'),
    },
    alias(SEARCH_PATH_IN_ENGLISH, SEARCH_PATH),
    {
      path: FACTS_PATH,
      data: { view: 'facts.title' },
      loadComponent: () => import('./features/facts/facts.page'),
    },
    alias(FACTS_PATH_IN_ENGLISH, FACTS_PATH),
    {
      path: WHO_PATH,
      data: { view: 'who.title' },
      loadComponent: () => import('./features/search/who.page'),
    },
    alias(WHO_PATH_IN_ENGLISH, WHO_PATH),
    {
      path: YOU_PATH,
      // Three columns of groups.
      data: { view: 'you.title', wide: true },
      loadComponent: () => import('./features/you/you.page'),
    },
    alias(YOU_PATH_IN_ENGLISH, YOU_PATH),
    {
      path: INVITATIONS_PATH,
      data: { view: 'inviting.list.title', wide: true },
      loadComponent: () => import('./features/invitations/invitations.page'),
    },
    alias(INVITATIONS_PATH_IN_ENGLISH, INVITATIONS_PATH),
    {
      path: INBOX_PATH,
      canMatch: [keeperOnly],
      data: { view: 'inbox.title', wide: true },
      loadComponent: () => import('./features/inbox/inbox.page'),
    },
    alias(INBOX_PATH_IN_ENGLISH, INBOX_PATH),

    ...OLD_ADDRESSES.map(([old, home]) => alias(old, home)),
  ]
}

/**
 * Every page is lazy. The shell frames the pages outside a tree and
 * `/t/:slug` frames the pages of one; an unknown path goes home. `view` is
 * the catalog key of what the tab of a page says: never who it is about.
 */
export function appRoutes(devMode: boolean): Routes {
  return [
    ...(devMode
      ? [
          ...KIT_LAYOUT_ROUTES,
          {
            path: KIT_NAVIGATION_PATH,
            loadComponent: () => import('./features/kit/navigation.page'),
          },
          { path: KIT_CHOSEN_PATH, loadComponent: () => import('./features/kit/chosen.page') },
        ]
      : []),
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
    // Beside the tree and not inside: it has the frame of a first visit and none of its pages.
    {
      path: `t/:slug/${ENTRY_LINK_PATH}`,
      loadComponent: () => import('./layouts/entry/entry.layout'),
    },
    {
      path: 't/:slug',
      loadComponent: () => import('./layouts/tree/tree.layout'),
      children: treeRoutes(),
    },
    { path: '**', redirectTo: '' },
  ]
}
