import { ENTRY_STEPS, entryStep, entryStepPath, type EntryProgress } from './entry_step'

const NOTHING: EntryProgress = {
  ...{ hasSide: false, hasName: false, hasPending: false, hasPerson: false },
  ...{ hasRole: false, hasLine: false, tells: false, hasEnded: false },
}
const EVERYTHING = Object.fromEntries(
  Object.keys(NOTHING).map((key) => [key, true])
) as unknown as EntryProgress

describe('entryStep', () => {
  it.each(ENTRY_STEPS)('test_after_a_reload_every_address_asks_the_first_question: %s', (step) => {
    expect(entryStep(step, NOTHING)).toBe('side')
  })

  it.each(ENTRY_STEPS)(
    'test_an_address_opens_its_question_once_the_rest_is_answered: %s',
    (step) => {
      expect(entryStep(step, EVERYTHING)).toBe(step)
    }
  )

  it.each([undefined, '', 'nobody', 7, ['name']])(
    'test_an_address_that_asks_nothing_known_begins_at_the_first_question: %s',
    (step) => {
      expect(entryStep(step, EVERYTHING)).toBe('side')
    }
  )

  it.each(['confirm', 'kinship', 'through', 'partner', 'words', 'result'])(
    'test_a_question_that_lost_what_it_is_about_goes_back_to_the_name: %s',
    (step) => {
      expect(entryStep(step, { ...NOTHING, hasSide: true, hasName: true })).toBe('name')
      expect(entryStep(step, { ...NOTHING, hasSide: true })).toBe('name')
    }
  )

  it('test_the_address_of_a_question_says_which_one_and_nothing_else', () => {
    expect(entryStepPath('glim', 'side')).toBe('/t/glim/invitacion?step=side')
  })
})
