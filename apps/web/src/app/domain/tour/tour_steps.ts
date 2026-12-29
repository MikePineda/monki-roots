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
  /** Whether the drawing of the ancestors has anybody to touch. */
  hasAncestors: boolean
}

const ALBUM: Record<WhoLooks, { heading: string; sentences: string[] }> = {
  you: { heading: 'yours', sentences: ['you'] },
  outside: { heading: 'yours', sentences: ['outside', 'dashed'] },
  looking: { heading: 'looking', sentences: ['looking'] },
  watching: { heading: 'watching', sentences: ['watching'] },
}

/** The steps of the tour: five, or four in a tree that has nobody to touch in its drawing. */
export function tourSteps({ who, isDesktop, isKeeper, hasAncestors }: TourVisit): TourStep[] {
  const album = ALBUM[who]
  const size = isDesktop ? 'desktop' : 'phone'
  const touch = isDesktop ? 'click' : 'touch'
  const you = who === 'looking' || who === 'watching' ? who : 'change'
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
    step('album', `title.${album.heading}`, [...album.sentences, touch]),
    step('places', 'title', [size, 'each', isDesktop ? 'lostClick' : 'lost']),
    ...(hasAncestors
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
