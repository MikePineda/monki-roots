import { TestBed } from '@angular/core/testing'
import { SharePreferences } from './share_preferences'

describe('SharePreferences', () => {
  const preferences = () => TestBed.inject(SharePreferences)
  const visitAgain = () => {
    TestBed.resetTestingModule()
    return preferences()
  }

  beforeEach(() => localStorage.clear())
  afterEach(() => vi.restoreAllMocks())

  it('test_the_link_is_off_until_the_sender_turns_it_on', () => {
    expect(preferences().withLink()).toBe(false)

    preferences().addLink(true)
    expect(preferences().withLink()).toBe(true)
    expect(visitAgain().withLink()).toBe(true)
    preferences().addLink(false)
    expect(visitAgain().withLink()).toBe(false)
  })

  it('test_the_text_goes_with_the_image_until_the_sender_turns_it_off', () => {
    expect(preferences().withText()).toBe(true)

    preferences().sendText(false)
    expect(visitAgain().withText()).toBe(false)
  })

  it('test_the_format_is_remembered_on_the_device', () => {
    expect(preferences().format()).toBe('post')

    preferences().choose('story')
    expect(visitAgain().format()).toBe('story')
  })

  it('test_nothing_about_a_tree_is_remembered', () => {
    preferences().choose('story')
    preferences().addLink(true)
    preferences().sendText(false)

    expect(Object.entries({ ...localStorage })).toEqual(
      expect.arrayContaining([
        ['monkiroots:share-format', 'story'],
        ['monkiroots:share-link', 'on'],
        ['monkiroots:share-text', 'off'],
      ])
    )
    expect(localStorage).toHaveLength(3)
  })

  it('test_a_stored_value_nobody_wrote_is_ignored', () => {
    localStorage.setItem('monkiroots:share-format', 'toString')
    localStorage.setItem('monkiroots:share-link', 'yes')
    localStorage.setItem('monkiroots:share-text', '')

    const { format, withLink, withText } = preferences()
    expect([format(), withLink(), withText()]).toEqual(['post', false, true])
  })

  it('test_a_blocked_storage_keeps_the_choice_for_the_visit', () => {
    const blocked = () => {
      throw new DOMException('blocked', 'SecurityError')
    }
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(blocked)
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked)

    expect(preferences().format()).toBe('post')
    preferences().choose('story')
    expect(preferences().format()).toBe('story')
  })
})
