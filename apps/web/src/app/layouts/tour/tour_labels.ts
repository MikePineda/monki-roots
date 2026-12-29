import type { TourLabels } from '../../shared/ui/tour/tour.component'

/** What the buttons of the tour say, and at which step of how many it is. */
export function tourLabels(
  say: (key: string, params?: Record<string, string>) => string,
  step: number,
  total: number
): TourLabels {
  return {
    count: say('tour.count', { step: `${step}`, total: `${total}` }),
    ...{ skip: say('tour.skip'), skipKey: say('tour.skipKey') },
    ...{ back: say('tour.back'), backKey: say('tour.backKey') },
    ...{ next: say('tour.next'), nextKey: say('tour.nextKey'), done: say('tour.done') },
  }
}
