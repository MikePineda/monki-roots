import { Location } from '@angular/common'
import { MOCK_PLATFORM_LOCATION_CONFIG } from '@angular/common/testing'
import { ApplicationInitStatus } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { provideRouter } from '@angular/router'
import { FAKE_SECRET } from '../../../testing/visitor-requests'
import { appSources } from '../../../testing/app-sources'
import { KeptLink, provideLinkAtStart } from './kept_link'

const OTHER_SECRET = FAKE_SECRET.replace('xyz', 'XYZ')

describe('KeptLink', () => {
  let location: Location
  let kept: KeptLink
  /** A page load at an address, before anything navigates. */
  const startAt = (address: string) => {
    TestBed.resetTestingModule()
    TestBed.configureTestingModule({
      providers: [
        { provide: MOCK_PLATFORM_LOCATION_CONFIG, useValue: { startUrl: address } },
        provideRouter([]),
      ],
    })
    location = TestBed.inject(Location)
    kept = TestBed.inject(KeptLink)
  }

  beforeEach(() => startAt(`http://localhost/t/glim/invitacion#${FAKE_SECRET}`))

  it('test_the_link_of_the_address_is_given_for_its_tree_and_for_no_other', () => {
    expect(kept.of('glim')).toBe(FAKE_SECRET)
    expect(kept.of('other')).toBeNull()
    expect(kept.of('GLIM')).toBeNull()
    expect(kept.of('')).toBeNull()
  })

  it('test_a_link_that_was_read_outlives_the_fragment_it_was_in', () => {
    kept.read()
    location.replaceState('/t/glim/invitacion')

    expect(kept.of('glim')).toBe(FAKE_SECRET)
    // On another page, of this tree or of another, it is still the link of its tree.
    location.replaceState('/t/other/hilo')
    expect([kept.of('glim'), kept.of('other')]).toEqual([FAKE_SECRET, null])
  })

  it('test_a_link_that_nobody_read_goes_with_its_fragment', () => {
    location.replaceState('/t/glim/invitacion')

    expect(kept.of('glim')).toBeNull()
  })

  it('test_a_link_in_the_address_replaces_the_one_that_was_kept', () => {
    kept.read()
    location.replaceState(`/t/glim/invitacion#${OTHER_SECRET}`)
    expect(kept.of('glim')).toBe(OTHER_SECRET)

    // Of another tree too: the page keeps one link, the last it saw.
    location.replaceState(`/t/other/invitacion#${FAKE_SECRET}`)
    expect([kept.of('glim'), kept.of('other')]).toEqual([null, FAKE_SECRET])
  })

  it('test_forgetting_is_for_one_tree_and_leaves_the_link_of_another', () => {
    kept.read()
    location.replaceState('/t/glim')

    kept.forget('other')
    expect(kept.of('glim')).toBe(FAKE_SECRET)
    kept.forget('glim')
    expect(kept.of('glim')).toBeNull()
  })

  it('test_a_spent_link_is_no_link_again_wherever_the_address_has_it', () => {
    kept.read()
    kept.spend({ slug: 'glim', secret: FAKE_SECRET })
    expect(kept.of('glim')).toBeNull()

    location.replaceState('/t/glim')
    location.replaceState(`/t/glim/hilo?lang=en#${FAKE_SECRET}`)
    expect(kept.of('glim')).toBeNull()
    expect(kept.isSpentIn(location.path(true))).toBe(true)
    expect(kept.isSpentIn('/t/glim/hilo')).toBe(false)
  })

  it('test_spending_a_link_leaves_a_newer_one_and_that_of_another_tree', () => {
    kept.spend({ slug: 'glim', secret: OTHER_SECRET })
    expect(kept.of('glim')).toBe(FAKE_SECRET)

    kept.spend({ slug: 'glim', secret: FAKE_SECRET })
    location.replaceState(`/t/other/invitacion#${FAKE_SECRET}`)
    expect(kept.of('other')).toBe(FAKE_SECRET)
    // And a spent one in the address does not cost the page the one it keeps.
    location.replaceState(`/t/glim/invitacion#${FAKE_SECRET}`)
    expect(kept.of('other')).toBe(FAKE_SECRET)
  })

  it('test_nothing_of_it_is_stored_or_said', () => {
    const said = vi.spyOn(console, 'log')
    kept.read()
    kept.of('glim')

    expect(JSON.stringify({ ...localStorage, ...sessionStorage })).not.toContain('mr_in_')
    expect(`${document.title}${document.cookie}`).not.toContain('mr_in_')
    expect(said).not.toHaveBeenCalled()
  })

  it('test_the_app_reads_the_address_when_it_starts_before_anything_navigates', async () => {
    const read = vi.spyOn(KeptLink.prototype, 'read')
    TestBed.resetTestingModule()
    TestBed.configureTestingModule({
      providers: [
        provideLinkAtStart(),
        provideRouter([]),
        {
          provide: MOCK_PLATFORM_LOCATION_CONFIG,
          useValue: { startUrl: `http://localhost/t/glim/invitacion#${FAKE_SECRET}` },
        },
      ],
    })
    await TestBed.inject(ApplicationInitStatus).donePromise

    // The app has it among what it starts with.
    const config = appSources().find(({ path }) => path === 'app.config.ts')
    expect(config?.text).toContain('    provideLinkAtStart(),\n')
    expect(read).toHaveBeenCalledTimes(1)
    // The fragment goes, as with a redirect or a change of the query: the link stays.
    TestBed.inject(Location).replaceState('/t/glim')
    read.mockImplementation(() => undefined)
    expect(TestBed.inject(KeptLink).of('glim')).toBe(FAKE_SECRET)
  })
})
