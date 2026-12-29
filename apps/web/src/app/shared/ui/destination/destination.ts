import type { IconName } from '../icon/icon-names'

/** One of the main places of the app, as the bottom navigation and the rail show it. */
export interface Destination {
  /** Its part of a test id: `nav.people`, `rail.people`. */
  id: string
  path: string
  label: string
  icon: IconName
  /** What it answers, under its label where the rail has room for it. */
  question?: string
  /** For a destination whose address begins the address of the others. */
  exact?: boolean
}
