import { tourSteps, type TourVisit } from './tour_steps'

const visit = (over: Partial<TourVisit> = {}): TourVisit => ({
  ...{ who: 'you', isDesktop: false, isKeeper: false, hasAncestors: true, ...over },
})
const ids = (over?: Partial<TourVisit>) => tourSteps(visit(over)).map(({ id }) => id)
const step = (id: string, over?: Partial<TourVisit>) =>
  tourSteps(visit(over)).find((one) => one.id === id)!

describe('tourSteps', () => {
  it('test_there_are_five_steps_in_one_order_for_everybody', () => {
    for (const who of ['you', 'outside', 'looking', 'watching'] as const) {
      for (const isDesktop of [true, false]) {
        expect(ids({ who, isDesktop })).toEqual(['album', 'places', 'person', 'search', 'you'])
      }
    }
  })

  it('test_a_tree_without_ancestors_has_no_drawing_to_touch_and_one_step_less', () => {
    expect(ids({ hasAncestors: false })).toEqual(['album', 'places', 'search', 'you'])
  })

  it('test_only_touching_a_person_leaves_the_first_page', () => {
    const away = tourSteps(visit()).filter(({ page }) => page !== 'home')
    expect(away.map(({ id, page }) => [id, page])).toEqual([['person', 'people']])
  })

  it('test_a_desktop_is_told_of_the_list_at_the_left_and_shown_the_side_panel', () => {
    expect(step('places').sentences[0]).toBe('tour.places.phone')
    expect(step('places', { isDesktop: true }).sentences[0]).toBe('tour.places.desktop')
    expect(step('album').sentences).toContain('tour.album.touch')
    expect(step('album', { isDesktop: true }).sentences).toContain('tour.album.click')
    expect(step('person').piece).toBe('drawing')
    expect(step('person', { isDesktop: true }).piece).toBe('panel')
  })

  it('test_the_dashed_circles_are_explained_to_whoever_the_tree_does_not_have', () => {
    expect(step('album', { who: 'outside' }).sentences).toContain('tour.album.dashed')
    expect(step('album').sentences).not.toContain('tour.album.dashed')
  })

  it('test_whoever_only_looks_is_told_where_to_say_who_they_are', () => {
    expect(step('you', { who: 'watching' }).sentences[0]).toBe('tour.you.watching')
    expect(step('you', { who: 'looking' }).sentences[0]).toBe('tour.you.looking')
  })

  it('test_only_the_keeper_is_told_of_the_notes_that_arrive', () => {
    const said = (isKeeper: boolean) =>
      tourSteps(visit({ isKeeper })).flatMap(({ sentences }) => sentences)
    expect(said(true)).toContain('tour.you.keeper')
    expect(said(false)).not.toContain('tour.you.keeper')
  })

  it('test_no_step_says_more_than_three_sentences', () => {
    for (const who of ['you', 'outside', 'looking', 'watching'] as const) {
      for (const { sentences } of tourSteps(visit({ who, isKeeper: true }))) {
        expect(sentences.length).toBeGreaterThan(1)
        expect(sentences.length).toBeLessThanOrEqual(3)
      }
    }
  })
})
