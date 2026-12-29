import type { AlbumFill } from '../album/album_fill'
import type { WhoLooks } from '../tree/viewer_choice'

export type TourStepId = 'album' | 'places' | 'person' | 'search' | 'you'

export interface TourStep {
  id: TourStepId
  /** The page that has what the step points at. */
  page: 'home' | 'people'
  /** The name of what it points at (`data-tour`). */
  piece: string
  corners: 'card' | 'pill'
  /** Its content reaches its edges, and the light leaves some air round it. */
  loose: boolean
  /** Keys of the catalogs; `{{name}}` in them is whom the tree is drawn from. */
  heading: string
  sentences: string[]
}

/** What decides the words: they say what this person has on this screen. */
export interface TourVisit {
  who: WhoLooks
  isDesktop: boolean
  /** Whoever keeps the tree. Nobody else is told that notes arrive somewhere. */
  isKeeper: boolean
  /** Whoever came in by a link, who said who they are and can correct it. */
  isGuest: boolean
  /** Who is there to be shown: with nobody, the drawing has nobody to touch either. */
  album: AlbumFill
}

const TITLES: Record<WhoLooks, string> = {
  ...{ you: 'yours', outside: 'yours' },
  ...{ looking: 'looking', watching: 'watching' },
}
const YOURS: Record<AlbumFill, string> = { whole: 'you', some: 'some', nobody: 'nobody' }
const THEIRS: Record<AlbumFill, string> = {
  ...{ whole: 'watching', some: 'watchingSome', nobody: 'watchingNobody' },
}

/** Who is in the album, what stands for somebody who is not, and that a face can be pressed. */
function albumSentences(who: WhoLooks, album: AlbumFill, press: string): string[] {
  const people = who === 'looking' ? 'looking' : (who === 'watching' ? THEIRS : YOURS)[album]
  return [people, ...(album === 'whole' ? [] : ['dashed']), ...(album === 'nobody' ? [] : [press])]
}

/** The steps of the tour: five, or four in a tree that has nobody to touch in its drawing. */
export function tourSteps({ who, isDesktop, isKeeper, isGuest, album }: TourVisit): TourStep[] {
  const size = isDesktop ? 'desktop' : 'phone'
  const touch = isDesktop ? 'click' : 'touch'
  const hasToSay = who === 'watching' && !isGuest
  const you = who === 'looking' || hasToSay ? who : 'change'
  const step = (
    id: TourStepId,
    heading: string,
    sentences: string[],
    over: Partial<TourStep> = {}
  ): TourStep => ({
    ...{ id, page: 'home', piece: id, corners: 'card', loose: false, ...over },
    heading: `tour.${id}.${heading}`,
    sentences: sentences.map((sentence) => `tour.${id}.${sentence}`),
  })
  return [
    step('album', `title.${TITLES[who]}`, albumSentences(who, album, touch)),
    step('places', 'title', [size, 'each', isDesktop ? 'lostClick' : 'lost']),
    ...(album !== 'nobody'
      ? [
          step('person', `title.${size}`, ['piece', size], {
            page: 'people',
            loose: true,
            piece: isDesktop ? 'panel' : 'drawing',
          }),
        ]
      : []),
    step('search', 'title', ['type', 'accents'], { corners: 'pill' }),
    step('you', 'title', [you, 'invite', ...(isKeeper ? ['keeper'] : [])], { corners: 'pill' }),
  ]
}
